// Read-only, production candidate campaign readiness check. Does not send or schedule.
const own=[3,4];
const norm=v=>typeof v==="string"?v.trim().toLowerCase():"";
const idOK=v=>Number.isSafeInteger(v)&&v>0;
const same=(a,b)=>JSON.stringify([...a].sort((x,y)=>x-y))===JSON.stringify([...b].sort((x,y)=>x-y));
function contactValid(c,email,id){
  if (!c || norm(c.email)!==email || !idOK(c.id) || (id!=null&&id!==c.id) ||
    !Array.isArray(c.listIds)||!c.listIds.every(idOK)||new Set(c.listIds).size!==c.listIds.length||
    typeof c.emailBlacklisted!=="boolean"||(c.listUnsubscribed!=null&&(!Array.isArray(c.listUnsubscribed)||!c.listUnsubscribed.every(idOK)))) {
    throw Error("Unverified Brevo contact");
  }
  return c;
}
function profileValid(p) {
  return p&&norm(p.email)&&typeof p.authConfirmed==="boolean"&&typeof p.active==="boolean"&&
    [true,false,null].includes(p.consent)&&["free","premium"].includes(p.level)&&
    typeof p.consentEvidenceValid==="boolean"&&typeof p.rememberedSuppression==="boolean"&&(p.linkedId==null||typeof p.linkedId==="string");
}
const eligible=p=>p.active&&p.authConfirmed&&norm(p.authEmail)===norm(p.email)&&p.consent===true&&p.consentEvidenceValid;
const signature=s=>JSON.stringify({outstanding:s.outstanding,profiles:[...s.profiles].sort((a,b)=>norm(a.email).localeCompare(norm(b.email)))});
export async function campaignPreflight({env,fetcher,readState,pageSize=50}) {
  if(env("SUPABASE_URL")!=="https://uihngfpmoasnofyrvpmw.supabase.co"||
     Number(env("BREVO_FREE_LIST_ID"))!==3||Number(env("BREVO_PREMIUM_LIST_ID"))!==4||!env("BREVO_HIVETAG_SYNC_API_KEY"))
    throw Error("Wrong production configuration");
  if(!Number.isInteger(pageSize)||pageSize<1||pageSize>500)throw Error("Invalid page size");
  const validateState=s=>{
    if(!s||!Number.isSafeInteger(s.outstanding)||s.outstanding<0||!Array.isArray(s.profiles)||!s.profiles.every(profileValid)||
       new Set(s.profiles.map(p=>norm(p.email))).size!==s.profiles.length)
      throw Error("Unverified database state");
    return s;
  };
  const initial=validateState(await readState());
  const result={ready:false,outstanding:initial.outstanding,eligible:0,suppressed:0,
    freeMembers:0,premiumMembers:0,missing:0,wrongTier:0,stale:0,unexpected:0,unlinked:0,
    suppressionReview:0,invalidConsentEvidence:0,databaseChanged:false};
  async function get(path,allow404=false){
    const r=await fetcher("https://api.brevo.com/v3"+path,{method:"GET",headers:{"api-key":env("BREVO_HIVETAG_SYNC_API_KEY"),accept:"application/json"},signal:AbortSignal.timeout(10000)});
    if(allow404&&r.status===404)return null;
    if(!r.ok)throw Error("Brevo GET failed HTTP "+r.status);
    return r.json();
  }
  // Read both lists completely before evaluating. IDs and email must agree.
  const membership=new Map(),emailIDs=new Map();
  for(const list of own){
    let offset=0,total=null;const seen=new Set();
    while(true){
      const p=await get(`/contacts/lists/${list}/contacts?limit=${pageSize}&offset=${offset}&sort=asc`);
      if(!p||!Number.isSafeInteger(p.count)||p.count<0||p.count>10000||
        (total!==null&&total!==p.count)||!Array.isArray(p.contacts)||p.contacts.length>pageSize)throw Error("Incomplete list pagination");
      total=p.count;
      for(const c of p.contacts){
        const email=norm(c?.email);
        if(!email||!idOK(c.id)||seen.has(c.id)||(emailIDs.has(email)&&emailIDs.get(email)!==c.id)||
          (membership.has(c.id)&&membership.get(c.id).email!==email))throw Error("Ambiguous list membership");
        seen.add(c.id);emailIDs.set(email,c.id);
        const record=membership.get(c.id)??{email,lists:[]};record.lists.push(list);membership.set(c.id,record);
      }
      offset+=p.contacts.length;
      if(offset===total)break;
      if(offset>total||p.contacts.length!==pageSize)throw Error("Incomplete list pagination");
    }
    if(list===3)result.freeMembers=total;else result.premiumMembers=total;
  }
  const profiles=new Map(initial.profiles.map(p=>[norm(p.email),p]));
  for(const member of membership.values()){
    const p=profiles.get(member.email);
    if(!p){result.unexpected++;continue;}
    if(!eligible(p))result.stale++;
  }
  for(const p of initial.profiles){
    if(p.consent===true&&!p.consentEvidenceValid)result.invalidConsentEvidence++;
    if(!eligible(p))continue;
    result.eligible++;
    const email=norm(p.email),target=p.level==="premium"?4:3;
    const c=await get("/contacts/"+encodeURIComponent(email)+"?identifierType=email_id",true);
    const listID=emailIDs.get(email);
    const seenLists=listID==null?[]:membership.get(listID).lists;
    if(!c){
      if(p.rememberedSuppression){result.suppressed++;if(seenLists.length)result.suppressionReview++;}
      else result.missing++;
      continue;
    }
    contactValid(c,email,listID);
    const actual=c.listIds.filter(id=>own.includes(id));
    if(!same(actual,seenLists))throw Error("List membership changed while being checked");
    const providerSuppressed=c.emailBlacklisted||(c.listUnsubscribed??[]).some(id=>own.includes(id));
    if(p.rememberedSuppression||providerSuppressed){
      result.suppressed++;
      // A new provider unsubscribe needs to be recorded durably before
      // any future membership changes. Never clear the remote suppression.
      if(!p.rememberedSuppression||actual.length)result.suppressionReview++;
      continue;
    }
    if(p.linkedId!==String(c.id))result.unlinked++;
    if(!actual.length)result.missing++;
    else if(!same(actual,[target]))result.wrongTier++;
  }
  const last=validateState(await readState());
  result.outstanding=Math.max(initial.outstanding,last.outstanding);
  result.databaseChanged=signature(initial)!==signature(last);
  result.ready=!result.databaseChanged&&
    [result.outstanding,result.missing,result.wrongTier,result.stale,result.unexpected,result.unlinked,result.suppressionReview,result.invalidConsentEvidence]
      .every(n=>n===0);
  return result;
}
