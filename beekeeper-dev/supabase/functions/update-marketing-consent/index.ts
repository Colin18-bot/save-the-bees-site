// @ts-nocheck
// deno-lint-ignore-file
// supabase/functions/update-marketing-consent/index.ts

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.1";

import { corsHeaders } from "../_shared/cors.ts";

const SUPABASE_URL =
  Deno.env.get("SUPABASE_URL") ??
  Deno.env.get("PROJECT_URL") ??
  "";

const SERVICE_ROLE =
  Deno.env.get("SERVICE_ROLE_KEY") ??
  Deno.env.get("SERVICE_ROLE") ??
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ??
  "";

/*
 * Current consent wording/version.
 *
 * Increment this only if the marketing consent wording is
 * materially changed in the future.
 */
const CONSENT_VERSION = "v1";

const ALLOWED_SOURCES = new Set([
  "existing_user_popup",
  "settings",
]);

/*
 * HiveTag staging-only Brevo consent rehearsal.
 * Intentionally fail closed outside the dedicated staging project and test email.
 * No global blocklist, other list, transactional-email, or campaign changes.
 */
async function syncStagingBrevoConsent(user, profile, env = (name) => Deno.env.get(name), fetcher = fetch) {
  const normalize = (value) => typeof value === "string" ? value.trim().toLowerCase() : "";
  const email = normalize(user.email);
  if (env("SUPABASE_URL") !== "https://ifftieqpxlychzrqetto.supabase.co" ||
      !email || email !== normalize(env("BREVO_STAGING_TEST_EMAIL"))) {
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
        !contact.listIds.every((id) => allowed.includes(id)) ||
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

  let contact = await request("GET", path, undefined, true);
  if (!contact) {
    if (!want) return { status: "not_subscribed", contactId: null };
    if (linkedId) throw new Error("Previously linked Brevo contact is missing; automatic recreation refused.");
    // Never upsert/merge a pre-existing contact. Never set emailBlacklisted.
    const created = await request("POST", "/contacts", { email, listIds: [target], updateEnabled: false });
    contact = validate(await request("GET", path));
    if (String(created.id) !== String(contact.id) || suppressed(contact) ||
        contact.listIds.length !== 1 || contact.listIds[0] !== target) {
      throw new Error("Created Brevo contact could not be verified.");
    }
    return { status: "subscribed", contactId: String(contact.id), listId: target };
  }
  validate(contact);

  // Never override an existing campaign blocklist or list unsubscribe.
  // A suppressed contact is not added to either list, even when the app says yes.
  const isSuppressed = suppressed(contact);
  const desired = want && !isSuppressed ? [target] : [];
  const remove = contact.listIds.filter((id) => !desired.includes(id));
  const add = desired.filter((id) => !contact.listIds.includes(id));
  const originalId = contact.id;
  if (add.length || remove.length) {
    // Use the verified contact ID rather than the email after the lookup.
    await request("PUT", "/contacts/" + originalId + "?identifierType=contact_id", {
      ...(add.length ? { listIds: add } : {}),
      ...(remove.length ? { unlinkListIds: remove } : {}),
    });
    contact = validate(await request("GET", path));
    if (contact.id !== originalId || contact.listIds.length !== desired.length ||
        !desired.every((id) => contact.listIds.includes(id)) ||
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

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...corsHeaders,
    },
  });
}

serve(async (request: Request) => {
  // CORS preflight
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: corsHeaders,
    });
  }

  if (request.method !== "POST") {
    return jsonResponse(
      {
        success: false,
        error: "Method not allowed. Use POST.",
      },
      405,
    );
  }

  try {
    if (!SUPABASE_URL || !SERVICE_ROLE) {
      return jsonResponse(
        {
          success: false,
          error: "Missing Supabase server configuration.",
        },
        500,
      );
    }

    /*
     * Authenticate the caller.
     */
    const authorization =
      request.headers.get("Authorization") ?? "";

    const accessToken =
      authorization.startsWith("Bearer ")
        ? authorization.slice(7).trim()
        : "";

    if (!accessToken) {
      return jsonResponse(
        {
          success: false,
          error: "Unauthorized: missing access token.",
        },
        401,
      );
    }

    const admin = createClient(
      SUPABASE_URL,
      SERVICE_ROLE,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      },
    );

    const {
      data: userData,
      error: userError,
    } = await admin.auth.getUser(accessToken);

    if (
      userError ||
      !userData?.user?.id
    ) {
      return jsonResponse(
        {
          success: false,
          error: "Unauthorized: invalid user session.",
        },
        401,
      );
    }

    const userId = userData.user.id;

    /*
     * Read and validate request.
     *
     * Expected:
     * {
     *   consent: true | false,
     *   source: "existing_user_popup" | "settings"
     * }
     */
    const body = await request
      .json()
      .catch(() => null);

    if (
      !body ||
      typeof body !== "object"
    ) {
      return jsonResponse(
        {
          success: false,
          error: "Invalid request body.",
        },
        400,
      );
    }

    if (typeof body.consent !== "boolean") {
      return jsonResponse(
        {
          success: false,
          error: "consent must be true or false.",
        },
        400,
      );
    }

    const source =
      typeof body.source === "string"
        ? body.source.trim()
        : "";

    if (!ALLOWED_SOURCES.has(source)) {
      return jsonResponse(
        {
          success: false,
          error: "Invalid consent source.",
        },
        400,
      );
    }

    /*
     * Server controls the timestamp and wording version.
     * The browser cannot supply either.
     */
    const updatedAt = new Date().toISOString();

    const {
      data: profile,
      error: updateError,
    } = await admin
      .from("profiles")
      .update({
        marketing_email_consent: body.consent,
        marketing_email_consent_updated_at: updatedAt,
        marketing_email_consent_source: source,
        marketing_email_consent_version: CONSENT_VERSION,
      })
      .eq("user_id", userId)
      .select(
        `
          email,
          subscription_level,
          brevo_contact_id,
          marketing_email_consent,
          marketing_email_consent_updated_at,
          marketing_email_consent_source,
          marketing_email_consent_version
        `,
      )
      .maybeSingle();

    if (updateError) {
      console.error(
        "update-marketing-consent profile update failed:",
        updateError,
      );

      return jsonResponse(
        {
          success: false,
          error: "Unable to save email preference.",
        },
        500,
      );
    }

    if (!profile) {
      return jsonResponse(
        {
          success: false,
          error: "User profile was not found.",
        },
        404,
      );
    }

    // Only the allowlisted, confirmed test account can reach Brevo on staging.
    let brevoSync;
    try {
      brevoSync = await syncStagingBrevoConsent(userData.user, profile);
      if (brevoSync.contactId != null && brevoSync.contactId !== profile.brevo_contact_id) {
        const { data: linked, error: linkError } = await admin
          .from("profiles")
          .update({ brevo_contact_id: brevoSync.contactId })
          .eq("user_id", userId)
          .eq("marketing_email_consent_updated_at", updatedAt)
          .select("user_id")
          .maybeSingle();
        if (linkError || !linked) throw new Error("Brevo contact link was not saved; retry.");
      }
    } catch (syncError) {
      // Do not log email addresses, API keys or Brevo response bodies.
      console.error("Staging Brevo synchronisation failed:", syncError.message);
      return jsonResponse({
        success: false,
        consentSaved: true,
        error: "Consent was recorded, but staging Brevo synchronisation failed. Please retry.",
      }, 502);
    }

    return jsonResponse({
      success: true,
      brevoSync,

      consent: {
        marketingEmailConsent:
          profile.marketing_email_consent,

        updatedAt:
          profile.marketing_email_consent_updated_at,

        source:
          profile.marketing_email_consent_source,

        version:
          profile.marketing_email_consent_version,
      },
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : String(error);

    console.error(
      "update-marketing-consent failed:",
      message,
    );

    return jsonResponse(
      {
        success: false,
        error: "Unable to save email preference.",
      },
      500,
    );
  }
});