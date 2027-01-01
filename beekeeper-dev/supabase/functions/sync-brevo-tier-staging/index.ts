// @ts-nocheck
// HiveTag staging rehearsal: process one committed, retryable consent/tier job.
// No public client permission: a one-time random database-issued token
// authorizes exactly one job. Production and other accounts are refused.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.1";
import { sweepStagingMemberships } from "./lifecycle-cleanup.mjs";
import { campaignPreflight } from "./campaign-preflight.mjs";

async function syncStagingBrevoConsent(user, profile, env = (name) => Deno.env.get(name), fetcher = fetch, suppressionStore) {
  const normalize = (value) => typeof value === "string" ? value.trim().toLowerCase() : "";
  const email = normalize(user.email);
  if (env("SUPABASE_URL") !== "https://ifftieqpxlychzrqetto.supabase.co" ||
      !email || ![normalize(env("BREVO_STAGING_TEST_EMAIL")), "cchorley19+hivetagtest2@gmail.com", "cchorley19+hivetagtest3@gmail.com"].includes(email)) {
    return { status: "not_enabled_for_account" };
  }
  if (!user.email_confirmed_at || normalize(profile.email) !== email) {
    throw new Error("Test account email is not confirmed or does not match its profile.");
  }
  const free = Number(env("BREVO_FREE_LIST_ID"));
  const premium = Number(env("BREVO_PREMIUM_LIST_ID"));
  const apiKey = env("BREVO_API_KEY");
  if (free !== 11 || premium !== 12 || !apiKey) {
    throw new Error("Staging Brevo configuration is missing or unexpected.");
  }
  if (!suppressionStore || typeof suppressionStore.has !== "function" ||
      typeof suppressionStore.record !== "function") throw new Error("Suppression configuration missing");
  const rememberedSuppression = await suppressionStore.has(email);
  if (typeof rememberedSuppression !== "boolean") throw new Error("Unverified suppression status");
  const allowed = [free, premium];
  if (!["free", "premium"].includes(profile.subscription_level)) {
    throw new Error("Unexpected test membership level.");
  }
  if (typeof profile.marketing_email_consent !== "boolean") {
    throw new Error("Test account has no explicit consent decision.");
  }
  const target = profile.subscription_level === "premium" ? premium : free;
  const want = profile.marketing_email_consent;
  const url = "https://api.brevo.com/v3";
  const path = "/contacts/" + encodeURIComponent(email) + "?identifierType=email_id";
  const linkedId = profile.brevo_contact_id == null ? "" : String(profile.brevo_contact_id).trim();

  async function request(method, endpoint, body, allow404 = false) {
    let response;
    try {
      response = await fetcher(url + endpoint, {
      method,
      headers: { "api-key": apiKey, "Content-Type": "application/json", accept: "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(10000),
      });
    } catch {
      throw new Error("Brevo HTTP request could not be completed.");
    }
    if (allow404 && response.status === 404) return null;
    if (!response.ok) throw new Error("Brevo " + method + " request failed (HTTP " + response.status + ").");
    if (response.status === 204) return {};
    try { return await response.json(); } catch { throw new Error("Brevo returned an invalid response."); }
  }

  function validate(contact) {
    if (!contact || normalize(contact.email) !== email || !Number.isSafeInteger(contact.id) ||
        contact.id <= 0 || !Array.isArray(contact.listIds) ||
        !contact.listIds.every((id) => Number.isSafeInteger(id) && id > 0) ||
        new Set(contact.listIds).size !== contact.listIds.length ||
        (linkedId && linkedId !== String(contact.id))) {
      throw new Error("Brevo test contact identity or list membership failed safety checks.");
    }
    if (typeof contact.emailBlacklisted !== "boolean" ||
        (contact.listUnsubscribed != null && (!Array.isArray(contact.listUnsubscribed) ||
          !contact.listUnsubscribed.every(Number.isSafeInteger)))) {
      throw new Error("Brevo suppression status could not be verified.");
    }
    return contact;
  }

  function suppressed(contact) {
    return contact.emailBlacklisted || (contact.listUnsubscribed ?? []).some((id) => allowed.includes(id));
  }

  const rememberProviderSuppression = async (contact) => {
    if (suppressed(contact)) {
      // Persist evidence before any unlink: Brevo may drop list-level
      // unsubscribe state when the contact leaves that list.
      await suppressionStore.record(email, contact.emailBlacklisted ? "global" : "list");
    }
  };
  let contact = await request("GET", path, undefined, true);
  if (!contact) {
    if (rememberedSuppression) return { status: "suppressed", contactId: linkedId || null };
    if (!want) return { status: "not_subscribed", contactId: null };
    if (linkedId) throw new Error("Previously linked Brevo contact is missing; automatic recreation refused.");
    // Never upsert/merge a pre-existing contact. Never set emailBlacklisted.
    const created = await request("POST", "/contacts", { email, listIds: [target], updateEnabled: false });
    contact = validate(await request("GET", path));
    await rememberProviderSuppression(contact);
    if (String(created.id) !== String(contact.id) || suppressed(contact) ||
        contact.listIds.length !== 1 || contact.listIds[0] !== target) {
      throw new Error("Created Brevo contact could not be verified.");
    }
    return { status: "subscribed", contactId: String(contact.id), listId: target };
  }
  validate(contact);
  await rememberProviderSuppression(contact);
  // A Brevo contact is account-wide. Only the two explicitly configured staging
  // list memberships are ours to manage. Never change memberships in other lists.
  const managed = (ids) => ids.filter((id) => allowed.includes(id));
  const unrelated = (ids) => ids.filter((id) => !allowed.includes(id)).sort((a, b) => a - b);
  const ownedBefore = managed(contact.listIds);
  const unrelatedBefore = unrelated(contact.listIds);

  // Do not claim a completely unrelated contact for a test account that has
  // opted out. If there is an owned membership, still remove it safely.
  if (!linkedId && !want && ownedBefore.length === 0) {
    return { status: (rememberedSuppression || suppressed(contact)) ? "suppressed" : "not_subscribed", contactId: null };
  }

  // Never override an existing campaign blocklist or list unsubscribe.
  // A suppressed contact is not added to either list, even when the app says yes.
  const isSuppressed = rememberedSuppression || suppressed(contact);
  const desired = want && !isSuppressed ? [target] : [];
  const remove = ownedBefore.filter((id) => !desired.includes(id));
  const add = desired.filter((id) => !ownedBefore.includes(id));
  const originalId = contact.id;
  if (add.length || remove.length) {
    // Use the verified contact ID rather than the email after the lookup.
    await request("PUT", "/contacts/" + originalId + "?identifierType=contact_id", {
      ...(add.length ? { listIds: add } : {}),
      ...(remove.length ? { unlinkListIds: remove } : {}),
    });
    contact = validate(await request("GET", path));
    await rememberProviderSuppression(contact);
    const ownedAfter = managed(contact.listIds);
    const unrelatedAfter = unrelated(contact.listIds);
    if (contact.id !== originalId || ownedAfter.length !== desired.length ||
        !desired.every((id) => ownedAfter.includes(id)) ||
        JSON.stringify(unrelatedAfter) !== JSON.stringify(unrelatedBefore) ||
        (desired.length && suppressed(contact))) {
      throw new Error("Brevo list changes could not be verified.");
    }
  }
  return {
    status: isSuppressed ? "suppressed" : want ? "subscribed" : "not_subscribed",
    contactId: String(contact.id),
    ...(desired.length ? { listId: target } : {}),
  };
}

const PROJECT_URL = "https://ifftieqpxlychzrqetto.supabase.co";
const TABLE = "hivetag_brevo_tier_jobs_staging";
const reply = (status, body) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
});
const sha256 = async (value) => [...new Uint8Array(
  await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)),
)].map((b) => b.toString(16).padStart(2, "0")).join("");

Deno.serve(async (req) => {
  if (Deno.env.get("SUPABASE_URL") !== PROJECT_URL) return reply(403, { error: "Wrong environment" });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed" });
  const serviceRole = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SERVICE_ROLE_KEY");
  if (!serviceRole) return reply(503, { error: "Not configured" });

  let body;
  try {
    if (Number(req.headers.get("content-length") || "0") > 512) return reply(413, { error: "Request too large" });
    const raw = await req.text();
    if (raw.length > 512) return reply(413, { error: "Request too large" });
    body = JSON.parse(raw);
  } catch {
    return reply(400, { error: "Invalid request" });
  }
  const { jobId, token } = body ?? {};
  if (typeof jobId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(jobId)
    || typeof token !== "string" || !/^[0-9a-f]{64}$/.test(token)) {
    return reply(401, { error: "Invalid job credentials" });
  }
  const admin = createClient(PROJECT_URL, serviceRole, { auth: { persistSession: false, autoRefreshToken: false } });
  // Atomically claim exactly one pending, recent job. No caller-supplied user ID.
  const tokenHash = await sha256(token);
  const { data: job, error: claimError } = await admin.from(TABLE)
    .update({ status: "processing", started_at: new Date().toISOString() })
    .eq("job_id", jobId).eq("token_hash", tokenHash).eq("status", "pending")
    .gt("dispatched_at", new Date(Date.now() - 10 * 60 * 1000).toISOString())
    .select("job_id,user_id,simulate_failure,job_kind").maybeSingle();
  if (claimError) {
    console.error("Staging Brevo tier job claim failed");
    return reply(503, { error: "Job unavailable" });
  }
  if (!job) return reply(401, { error: "Invalid, expired or already claimed job" });

  const suppressionStore = {
    has: async (email) => {
      const hash = await sha256(email.trim().toLowerCase());
      const { data, error } = await admin.from("hivetag_brevo_suppressions_staging")
        .select("email_hash").eq("email_hash", hash).maybeSingle();
      if (error) throw new Error("Suppression lookup failed");
      return !!data;
    },
    record: async (email, reason) => {
      const hash = await sha256(email.trim().toLowerCase());
      const { error } = await admin.from("hivetag_brevo_suppressions_staging")
        .upsert({ email_hash: hash, reason }, { onConflict: "email_hash", ignoreDuplicates: true });
      if (error) throw new Error("Suppression evidence could not be saved");
    },
  };
  const finish = async (status, outcome, retryable = false) => {
    const { error } = await admin.from(TABLE)
      .update({ status, outcome, retryable, finished_at: new Date().toISOString(),
        ...(status === "failed" ? { last_failure: outcome, last_failure_at: new Date().toISOString() } : {}) })
      .eq("job_id", job.job_id).eq("token_hash", tokenHash).eq("status", "processing");
    if (error) throw new Error("Unable to record job result");
  };
  try {
    // Controlled one-shot outage simulation, set only by the private database dispatcher.
    // It must fail before accessing the real Brevo API.
    if (job.simulate_failure) {
      await finish("failed", "simulated_brevo_503", true);
      return reply(503, { error: "Simulated staging outage" });
    }
    if (job.job_kind === "campaign_preflight") {
      const readState = async () => {
        const { count, error: queueError } = await admin.from(TABLE)
          .select("job_id", { head: true, count: "exact" })
          .in("status", ["pending","processing","failed","dispatch_failed"])
          .neq("job_kind", "campaign_preflight");
        if (queueError || !Number.isSafeInteger(count)) throw new Error("Campaign queue state unavailable");
        const norm=(email)=>typeof email==="string"?email.trim().toLowerCase():"";
        const pilotEmails=[...new Set([norm(Deno.env.get("BREVO_STAGING_TEST_EMAIL")),
          "cchorley19+hivetagtest2@gmail.com","cchorley19+hivetagtest3@gmail.com"].filter(Boolean))];
        const { data, error } = await admin.from("profiles")
          .select("user_id,email,marketing_email_consent,marketing_email_consent_updated_at,subscription_level,brevo_contact_id")
          .in("email",pilotEmails);
        if (error || !Array.isArray(data)) throw new Error("Campaign profile state unavailable");
        const profiles=[];
        for(const p of data){
          const {data:a,error:authError}=await admin.auth.admin.getUserById(p.user_id);
          if(authError||!a?.user)throw new Error("Campaign auth state unavailable");
          const u=a.user;
          if(u.banned_until&&!Number.isFinite(Date.parse(u.banned_until)))throw new Error("Unverified account status");
          profiles.push({
            userId:p.user_id,email:p.email,authEmail:u.email,authConfirmed:!!u.email_confirmed_at,
            authConfirmedAt:u.email_confirmed_at??null,active:!u.deleted_at&&(!u.banned_until||Date.parse(u.banned_until)<=Date.now()),
            consent:p.marketing_email_consent,consentUpdatedAt:p.marketing_email_consent_updated_at,
            level:p.subscription_level,linkedId:p.brevo_contact_id??null,
            rememberedSuppression:await suppressionStore.has(norm(p.email)),
          });
        }
        return {outstanding:count,profiles};
      };
      const report=await campaignPreflight({env:(name)=>Deno.env.get(name),fetcher:fetch,readState});
      await finish("succeeded", JSON.stringify({kind:"campaign_preflight",...report}));
      return reply(200,{status:report.ready?"ready":"not_ready"});
    }
    if (job.job_kind === "lifecycle_audit" || job.job_kind === "lifecycle_cleanup") {
      // For cleanup the old account may no longer exist. The authoritative
      // lookup always resolves by the Brevo contact's current email address.
      // A lookup error is not interpreted as a missing profile.
      const lookup = async (email) => {
        const { data: p, error } = await admin.from("profiles")
          .select("user_id,email,marketing_email_consent,subscription_level")
          .eq("email", email).maybeSingle();
        if (error) throw new Error("Lifecycle profile lookup failed");
        if (!p) return { kind: "missing" };
        const { data: a, error: authError } = await admin.auth.admin.getUserById(p.user_id);
        if (authError || !a?.user) throw new Error("Lifecycle auth lookup failed");
        const u = a.user;
        if (u.banned_until && !Number.isFinite(Date.parse(u.banned_until))) {
          throw new Error("Unverified account status");
        }
        return {
          kind: "found", profileEmail: p.email, authEmail: u.email,
          authConfirmed: !!u.email_confirmed_at,
          active: !u.deleted_at && (!u.banned_until || Date.parse(u.banned_until) <= Date.now()),
          consent: p.marketing_email_consent, level: p.subscription_level,
        };
      };
      const mode = job.job_kind === "lifecycle_audit" ? "audit" : "repair";
      const summary = await sweepStagingMemberships({
        env: (name) => Deno.env.get(name), fetcher: fetch, lookup, mode,
      });
      // Counts only; no addresses, contact identifiers, or secrets.
      const outcome = JSON.stringify({ mode, ...summary });
      if (summary.unexpected || summary.suppressionReview) {
        await finish("failed", outcome, false);
        return reply(409, { status: "review_required" });
      }
      await finish("succeeded", outcome);
      return reply(200, { status: "succeeded" });
    }
    if (job.job_kind !== "reconcile") {
      await finish("failed", "invalid_job_kind", false);
      return reply(400, { error: "Invalid job kind" });
    }
    const { data: auth, error: authError } = await admin.auth.admin.getUserById(job.user_id);
    if (authError || !auth?.user) throw new Error("Unable to read test account");
    const { data: profile, error: profileError } = await admin.from("profiles")
      .select("email,subscription_level,marketing_email_consent,brevo_contact_id")
      .eq("user_id", job.user_id).maybeSingle();
    if (profileError || !profile) throw new Error("Unable to read test profile");
    // Always reconcile the latest profile, not a stale event payload.
    const result = await syncStagingBrevoConsent(auth.user, profile, (name) => Deno.env.get(name), fetch, suppressionStore);
    if (result.status === "not_enabled_for_account") {
      await finish("skipped", result.status);
      return reply(200, { status: "skipped" });
    }
    if (profile.brevo_contact_id != null && result.contactId !== String(profile.brevo_contact_id)) {
      throw new Error("Test contact ID mismatch");
    }
    if (profile.brevo_contact_id == null && result.contactId != null) {
      const { data: linked, error: linkError } = await admin.from("profiles")
        .update({ brevo_contact_id: result.contactId })
        .eq("user_id", job.user_id).eq("email", profile.email).is("brevo_contact_id", null)
        .select("user_id").maybeSingle();
      if (linkError || !linked) throw new Error("Unable to save the verified test contact link");
    }
    if (result.status === "suppressed") {
      await finish("skipped", result.status);
      return reply(200, { status: "skipped" });
    }
    await finish("succeeded", result.status + (result.listId ? ":" + result.listId : ""));
    return reply(200, { status: "succeeded" });
  } catch (err) {
    // No token, email, key, Brevo body or personal details in logs or responses.
    console.error("Staging Brevo tier sync failed");
    const code = typeof err?.message === "string" ? err.message.match(/Brevo (?:GET|POST|PUT)(?: request)? failed [(]?HTTP ([0-9]{3})[)]?/)?.[1] : null;
    const retryable = code ? [408, 425, 429].includes(Number(code)) || Number(code) >= 500 :
      !/safety checks|configuration|Unexpected test|no explicit consent|not confirmed|automatic recreation refused|contact ID mismatch/i.test(String(err?.message ?? ""));
    try { await finish("failed", code ? "brevo_http_" + code : "sync_failed", retryable); } catch { console.error("Job result could not be recorded"); }
    return reply(502, { error: "Staging tier sync failed" });
  }
});
