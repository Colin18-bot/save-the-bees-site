// REVIEW CANDIDATE. Only previously managed identities can be removed from lists 3 and 4.
const PRODUCTION = "https://uihngfpmoasnofyrvpmw.supabase.co";
const OWN = [3, 4];
const normalize = email => typeof email === "string" ? email.trim().toLowerCase() : "";
const idOK = id => Number.isSafeInteger(id) && id > 0;
const sorted = ids => [...ids].sort((a,b)=>a-b);
const same = (a,b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));

function validateContact(c, email, id) {
  if (!c || !normalize(c.email) || !idOK(c.id) ||
      (email != null && normalize(c.email) !== email) ||
      (id != null && c.id !== id) ||
      !Array.isArray(c.listIds) || !c.listIds.every(idOK) ||
      new Set(c.listIds).size !== c.listIds.length ||
      typeof c.emailBlacklisted !== "boolean" ||
      (c.listUnsubscribed != null &&
       (!Array.isArray(c.listUnsubscribed) || !c.listUnsubscribed.every(idOK)))) {
    throw Error("Unverified Brevo contact identity or suppression state");
  }
  return c;
}

function eligibility(record,email) {
  // The authoritative adapter must distinguish absence from database/API errors.
  // An error, malformed record, or ambiguous result must abort the sweep.
  if (record?.kind === "missing") return "stale";
  if (record?.kind !== "found" || normalize(record.profileEmail) !== email ||
      typeof record.authConfirmed !== "boolean" ||
      typeof record.active !== "boolean" ||
      ![true,false,null].includes(record.consent)) {
    throw Error("Unverified profile lookup");
  }
  if (!record.active || !record.authConfirmed || normalize(record.authEmail)!==email ||
      record.consent!==true) return "stale";
  if (record.consent===true&&record.consentEvidenceValid!==true) return "stale";
  if (!["free","premium"].includes(record.level)) throw Error("Unknown membership level");
  return "eligible";
}

export async function sweepProductionMemberships({
  env, fetcher, lookup, isPreviouslyManaged, suppressionStore, assertWriteEnabled, mode = "audit", pageSize = 50,
}) {
  if (env("SUPABASE_URL") !== PRODUCTION ||
      Number(env("BREVO_FREE_LIST_ID")) !== 3 ||
      Number(env("BREVO_PREMIUM_LIST_ID")) !== 4 ||
      !env("BREVO_HIVETAG_SYNC_API_KEY")) throw Error("Wrong production configuration");
  if (!["audit", "repair"].includes(mode) || !Number.isInteger(pageSize) ||
      pageSize < 1 || pageSize > 500) throw Error("Invalid mode or page size");
  if (typeof isPreviouslyManaged !== "function" || !suppressionStore || typeof suppressionStore.record !== "function" ||
    typeof suppressionStore.has !== "function") throw Error("Missing lifecycle safeguards");
  if(mode==="repair" && (env("BREVO_HIVETAG_SYNC_WRITE_ENABLED")!=="true" || typeof assertWriteEnabled!=="function")) throw Error("Production writes disabled");
  const summary = {scanned:0, eligible:0, stale:0, repaired:0, unchanged:0,
    unexpected:0, suppressionReview:0, changedDuringCheck:0};
  async function request(method,path,body,allow404=false) {
    const response = await fetcher("https://api.brevo.com/v3"+path,{
      method, headers:{"api-key":env("BREVO_HIVETAG_SYNC_API_KEY"),accept:"application/json","Content-Type":"application/json"},
      ...(body===undefined?{}:{body:JSON.stringify(body)}),
      signal:AbortSignal.timeout(10000)
    });
    if (allow404 && response.status===404) return null;
    if (!response.ok) throw Error("Brevo "+method+" failed HTTP "+response.status);
    if (response.status===204) return {};
    return response.json();
  }
  // Read a complete stable-enough snapshot before making any changes.
  // If pagination is inconsistent, stop before all writes and repeat later.
  const candidates = new Map(), byEmail = new Map();
  for (const listId of OWN) {
    let offset=0,total=null;
    const seen=new Set();
    while (true) {
      const page = await request("GET",`/contacts/lists/${listId}/contacts?limit=${pageSize}&offset=${offset}&sort=asc`);
      if (!page || !Number.isSafeInteger(page.count) || page.count<0 ||
          !Array.isArray(page.contacts) || page.contacts.length>pageSize ||
          (total!==null && total!==page.count) || page.count>10000) {
        throw Error("Incomplete or unstable list pagination");
      }
      total=page.count;
      for (const item of page.contacts) {
        if (!item || !idOK(item.id) || !normalize(item.email) || seen.has(item.id)) {
          throw Error("Malformed or duplicate list contact");
        }
        seen.add(item.id);
        const email=normalize(item.email);
        if ((candidates.has(item.id)&&candidates.get(item.id)!==email) ||
            (byEmail.has(email)&&byEmail.get(email)!==item.id)) throw Error("Ambiguous list contact");
        candidates.set(item.id,email);byEmail.set(email,item.id);
      }
      offset+=page.contacts.length;
      if (offset===total) break;
      if (offset>total || page.contacts.length!==pageSize) throw Error("Incomplete list pagination");
    }
  }
  summary.scanned=candidates.size;
  const stale=[];
  for (const [id,email] of candidates) {
    // Never claim or remove an address merely because it appears in a list.
    if ((await isPreviouslyManaged(email,id)) !== true) {summary.unexpected++;continue;}
    const c=await request("GET",`/contacts/${id}?identifierType=contact_id`,undefined,true);
    if (!c) {summary.unchanged++;continue;}
    validateContact(c,email,id);
    if (!c.listIds.some(i=>OWN.includes(i))) {summary.unchanged++;continue;}
    const remembered=await suppressionStore.has(email);
    if(typeof remembered!=="boolean")throw Error("Unverified suppression ledger");
    const suppressed=remembered||c.emailBlacklisted||(c.listUnsubscribed??[]).some(i=>OWN.includes(i));
    if (eligibility(await lookup(email),email)==="eligible"&&!suppressed) {summary.eligible++;continue;}
    summary.stale++;
    // Suppression evidence is recorded durably in repair mode before unlinking.
    if (mode==="audit"&&suppressed&&!remembered) summary.suppressionReview++;
    stale.push({id,email});
  }
  // Audit mode is genuinely read-only. Unknown list addresses or outstanding
  // list unsubscribe evidence block automated repair.
  if (mode==="audit" || summary.unexpected || summary.suppressionReview) return summary;
  for (const {id,email} of stale) {
    const fresh = await request("GET",`/contacts/${id}?identifierType=contact_id`,undefined,true);
    if (!fresh) {summary.unchanged++;continue;}
    validateContact(fresh,email,id);
    if((await isPreviouslyManaged(email,id))!==true){summary.unexpected++;continue;}
    const remembered=await suppressionStore.has(email);
    if(typeof remembered!=="boolean")throw Error("Unverified suppression ledger");
    const providerSuppressed=fresh.emailBlacklisted||(fresh.listUnsubscribed??[]).some(i=>OWN.includes(i));
    if(providerSuppressed) await suppressionStore.record(email,fresh.emailBlacklisted?"global":"list");
    // Recheck current auth and consent immediately before any membership change.
    if (eligibility(await lookup(email),email)==="eligible"&&!remembered&&!providerSuppressed) {summary.changedDuringCheck++;continue;}
    const remove=fresh.listIds.filter(i=>OWN.includes(i));
    if (!remove.length) {summary.unchanged++;continue;}
    const unrelated=fresh.listIds.filter(i=>!OWN.includes(i));
    if((await assertWriteEnabled())!==true)throw Error("Production writes disabled");
    await request("PUT",`/contacts/${id}?identifierType=contact_id`,{unlinkListIds:remove});
    const after=validateContact(await request("GET",`/contacts/${id}?identifierType=contact_id`),email,id);
    if (after.listIds.some(i=>OWN.includes(i)) || !same(after.listIds,unrelated) ||
        after.emailBlacklisted!==fresh.emailBlacklisted ||
        !same((after.listUnsubscribed??[]).filter(i=>!OWN.includes(i)),(fresh.listUnsubscribed??[]).filter(i=>!OWN.includes(i)))) {
      throw Error("Cleanup result could not be verified");
    }
    summary.repaired++;
  }
  return summary;
}


