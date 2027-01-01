// REVIEW CANDIDATE ONLY. Default mode is read-only. No network/DB adapter is included here.
export async function syncProductionBrevoConsent(user, profile, env, fetcher, suppressionStore, {mode = "audit", assertCurrent} = {}) {
  const normalize = (value) => typeof value === "string" ? value.trim().toLowerCase() : "";
  const email = normalize(user.email);
  if (env("SUPABASE_URL") !== "https://uihngfpmoasnofyrvpmw.supabase.co") {
    throw new Error("Wrong production environment");
  }
  const free = Number(env("BREVO_FREE_LIST_ID"));
  const premium = Number(env("BREVO_PREMIUM_LIST_ID"));
  const apiKey = env("BREVO_HIVETAG_SYNC_API_KEY");
  if (free !== 3 || premium !== 4 || !apiKey) {
    throw new Error("Production Brevo configuration is missing or unexpected.");
  }
  if (!["audit","write"].includes(mode)) throw new Error("Invalid mode");
  if (mode === "write" && (env("BREVO_HIVETAG_SYNC_WRITE_ENABLED") !== "true" || typeof assertCurrent !== "function")) {
    throw new Error("Production writes disabled");
  }
  if (!email || !user.email_confirmed_at || normalize(profile.email) !== email ||
      user.deleted_at || (user.banned_until && !(Date.parse(user.banned_until) <= Date.now()))) {
    throw new Error("Account email is not confirmed or does not match an active profile.");
  }
  if (profile.marketing_email_consent === true &&
      (!profile.marketing_email_consent_updated_at ||
       !Number.isFinite(Date.parse(profile.marketing_email_consent_updated_at)) ||
       profile.marketing_email_consent_version !== "v1" ||
       !["registration","existing_user_popup","settings"].includes(profile.marketing_email_consent_source))) {
    throw new Error("Affirmative consent evidence missing or unrecognised");
  }
  if (!suppressionStore || typeof suppressionStore.has !== "function" ||
      typeof suppressionStore.record !== "function") throw new Error("Suppression configuration missing");
  const rememberedSuppression = await suppressionStore.has(email);
  if (typeof rememberedSuppression !== "boolean") throw new Error("Unverified suppression status");
  const allowed = [free, premium];
  if (!["free", "premium"].includes(profile.subscription_level)) {
    throw new Error("Unexpected membership level.");
  }
  if (typeof profile.marketing_email_consent !== "boolean") {
    throw new Error("Account has no explicit consent decision.");
  }
  const target = profile.subscription_level === "premium" ? premium : free;
  const want = profile.marketing_email_consent;
  const url = "https://api.brevo.com/v3";
  const path = "/contacts/" + encodeURIComponent(email) + "?identifierType=email_id";
  const linkedId = profile.brevo_contact_id == null ? "" : String(profile.brevo_contact_id).trim();

  async function request(method, endpoint, body, allow404 = false) {
    if (method !== "GET") {
      if (mode !== "write") throw new Error("Audit must not write");
      if (await assertCurrent(user, profile, {method, contactId:method === "PUT" ? endpoint.match(/^\/contacts\/([1-9][0-9]*)\?/)[1] : null}) !== true) throw new Error("Current account state changed or writes disabled");
    }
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
      throw new Error("Brevo contact identity or list membership failed safety checks.");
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
    if (mode === "write" && suppressed(contact)) {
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
    if (mode === "audit") return {status:"would_create",contactId:null,listId:target};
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
  // A Brevo contact is account-wide. Only the two explicitly configured production
  // list memberships are ours to manage. Never change memberships in other lists.
  const managed = (ids) => ids.filter((id) => allowed.includes(id));
  const unrelated = (ids) => ids.filter((id) => !allowed.includes(id)).sort((a, b) => a - b);
  const ownedBefore = managed(contact.listIds);
  const unrelatedBefore = unrelated(contact.listIds);

  // Do not claim a completely unrelated contact for an account that has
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
  if (mode === "audit") return {status:isSuppressed?"suppressed":want?(add.length||remove.length?"would_update":"already_correct"):"not_subscribed",contactId:String(contact.id),add,remove};
  if (add.length || remove.length) {
    // Use the verified contact ID rather than the email after the lookup.
    await request("PUT", "/contacts/" + originalId + "?identifierType=contact_id", {
      ...(add.length ? { listIds: add } : {}),
      ...(remove.length ? { unlinkListIds: remove } : {}),
    });
    const globalBefore = contact.emailBlacklisted;
    const otherUnsubBefore = unrelated(contact.listUnsubscribed ?? []);
    contact = validate(await request("GET", path));
    await rememberProviderSuppression(contact);
    const ownedAfter = managed(contact.listIds);
    const unrelatedAfter = unrelated(contact.listIds);
    if (contact.id !== originalId || ownedAfter.length !== desired.length ||
        !desired.every((id) => ownedAfter.includes(id)) ||
        JSON.stringify(unrelatedAfter) !== JSON.stringify(unrelatedBefore) ||
        contact.emailBlacklisted !== globalBefore ||
        JSON.stringify(unrelated(contact.listUnsubscribed ?? [])) !== JSON.stringify(otherUnsubBefore) ||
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
