-- Staging rehearsal only. Apply with the cleanup worker, not in isolation.
-- Existing login-time MarketingConsentGate prompts when consent becomes NULL.
DO $guard$
BEGIN
  IF to_regclass('hivetag_brevo_test_internal.pilot') IS NULL
     OR to_regclass('public.hivetag_brevo_tier_jobs_staging') IS NULL THEN
    RAISE EXCEPTION 'Staging pilot schema missing; refusing this migration';
  END IF;
END
$guard$;

CREATE FUNCTION hivetag_brevo_test_internal.reset_consent_after_email_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO pg_catalog
AS $fn$
BEGIN
  -- The authoritative auth email synchronizer is owned by postgres.
  -- Direct browser profile edits must never reset or reassign this preference.
  IF current_user <> 'postgres' OR
     lower(NEW.email::text) IS NOT DISTINCT FROM lower(OLD.email::text) THEN
    RETURN NEW;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM hivetag_brevo_test_internal.pilot p WHERE p.user_id = OLD.user_id
  ) OR NOT EXISTS (
    SELECT 1 FROM auth.users u WHERE u.id = NEW.user_id
      AND lower(u.email) = lower(NEW.email::text)
  ) THEN
    RETURN NEW;
  END IF;

  -- An existing contact ID belongs to the old address and cannot be reused.
  -- The dedicated membership sweep removes that old address from staging lists.
  NEW.brevo_contact_id := NULL;

  IF OLD.marketing_email_consent IS FALSE THEN
    -- Never convert a prior decline into a prompt or a new subscription.
    NEW.marketing_email_consent := FALSE;
    NEW.marketing_email_consent_updated_at := OLD.marketing_email_consent_updated_at;
    NEW.marketing_email_consent_source := OLD.marketing_email_consent_source;
    NEW.marketing_email_consent_version := OLD.marketing_email_consent_version;
  ELSE
    -- A previously affirmative or undecided account must make a fresh choice.
    NEW.marketing_email_consent := NULL;
    NEW.marketing_email_consent_updated_at := NULL;
    NEW.marketing_email_consent_source := NULL;
    NEW.marketing_email_consent_version := NULL;
  END IF;
  RETURN NEW;
END
$fn$;

REVOKE ALL ON FUNCTION hivetag_brevo_test_internal.reset_consent_after_email_change() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER hivetag_staging_reset_consent_on_email_change
BEFORE UPDATE OF email ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION hivetag_brevo_test_internal.reset_consent_after_email_change();
