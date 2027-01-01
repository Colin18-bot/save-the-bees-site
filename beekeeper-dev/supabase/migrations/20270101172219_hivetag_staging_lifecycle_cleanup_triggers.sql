-- Staging only: this migration also installs the cleanup queue trigger.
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

CREATE OR REPLACE FUNCTION hivetag_brevo_test_internal.dispatch_retry()
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE v_job record; v_token text; v_request bigint; v_simulate boolean;
BEGIN
  IF NOT pg_try_advisory_xact_lock(20270101,11) THEN RETURN; END IF;
  UPDATE public.hivetag_brevo_tier_jobs_staging
  SET status='failed', outcome='lease_expired', last_failure='lease_expired',
      last_failure_at=clock_timestamp(), finished_at=clock_timestamp(), retryable=true
  WHERE status IN ('pending','processing') AND dispatched_at IS NOT NULL
    AND dispatched_at < clock_timestamp()-interval '10 minutes';
  IF EXISTS (SELECT 1 FROM public.hivetag_brevo_tier_jobs_staging
    WHERE status IN ('pending','processing') AND dispatched_at IS NOT NULL) THEN RETURN; END IF;

  SELECT j.job_id,j.user_id,j.attempt_count,j.job_kind INTO v_job
  FROM public.hivetag_brevo_tier_jobs_staging j
  JOIN hivetag_brevo_test_internal.pilot t ON t.user_id=j.user_id
  WHERE j.attempt_count < 5 AND j.next_attempt_at <= clock_timestamp()
    AND ((j.status='pending' AND j.dispatched_at IS NULL)
      OR (j.status IN ('failed','dispatch_failed') AND j.retryable))
  ORDER BY CASE WHEN j.job_kind='lifecycle_cleanup' THEN 0 WHEN j.job_kind='reconcile' THEN 1 ELSE 2 END,
    j.created_at DESC,j.job_id DESC LIMIT 1 FOR UPDATE OF j SKIP LOCKED;
  IF NOT FOUND THEN RETURN; END IF;

  -- A newer job supersedes only older work of the same kind; lifecycle cleanup
  -- must never be superseded by ordinary account reconciliation. Every dispatched
  -- job reads live consent and tier again. Retain last_failure for review.
  UPDATE public.hivetag_brevo_tier_jobs_staging
  SET status='skipped',outcome='superseded',finished_at=clock_timestamp(),retryable=false
  WHERE user_id=v_job.user_id AND job_id<>v_job.job_id AND job_kind=v_job.job_kind
    AND status IN ('pending','failed','dispatch_failed')
    AND created_at < (SELECT created_at FROM public.hivetag_brevo_tier_jobs_staging WHERE job_id=v_job.job_id);

  SELECT simulate_failure_once INTO v_simulate FROM hivetag_brevo_test_internal.pilot
    WHERE user_id=v_job.user_id FOR UPDATE;
  UPDATE hivetag_brevo_test_internal.pilot SET simulate_failure_once=false WHERE user_id=v_job.user_id;
  v_token := replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-','');
  UPDATE public.hivetag_brevo_tier_jobs_staging
  SET status='pending', outcome=NULL, token_hash=encode(sha256(convert_to(v_token,'UTF8')),'hex'),
      attempt_count=attempt_count+1, dispatched_at=clock_timestamp(), started_at=NULL, finished_at=NULL,
      next_attempt_at=clock_timestamp()+make_interval(secs => (15*power(2,v_job.attempt_count))::double precision),
      request_id=NULL, simulate_failure=coalesce(v_simulate,false)
  WHERE job_id=v_job.job_id;
  BEGIN
    SELECT net.http_post(
      url := 'https://ifftieqpxlychzrqetto.supabase.co/functions/v1/sync-brevo-tier-staging',
      body := jsonb_build_object('jobId',v_job.job_id,'token',v_token),
      headers := jsonb_build_object('Content-Type','application/json'),
      timeout_milliseconds := 30000
    ) INTO v_request;
    UPDATE public.hivetag_brevo_tier_jobs_staging SET request_id=v_request WHERE job_id=v_job.job_id;
  EXCEPTION WHEN OTHERS THEN
    UPDATE public.hivetag_brevo_tier_jobs_staging SET status='dispatch_failed',
      outcome='dispatch_failed',last_failure='dispatch_failed',last_failure_at=clock_timestamp(),
      finished_at=clock_timestamp(),retryable=true WHERE job_id=v_job.job_id;
  END;
END;
$function$;

CREATE FUNCTION hivetag_brevo_test_internal.enqueue_lifecycle_cleanup()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog
AS $enqueue$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM hivetag_brevo_test_internal.pilot t WHERE t.user_id=OLD.user_id)
     OR NOT EXISTS (SELECT 1 FROM hivetag_brevo_test_internal.registration_allowlist a WHERE a.email=lower(OLD.email::text)) THEN
    IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
  END IF;
  IF TG_OP='UPDATE' THEN
    IF lower(OLD.email::text) IS NOT DISTINCT FROM lower(NEW.email::text) OR NOT EXISTS (
      SELECT 1 FROM auth.users u WHERE u.id=NEW.user_id AND lower(u.email)=lower(NEW.email::text)
    ) THEN RETURN NEW; END IF;
  END IF;
  -- Queue only. No Brevo network call can delay login, confirmation, or deletion.
  INSERT INTO public.hivetag_brevo_tier_jobs_staging(job_id,user_id,token_hash,target_level,job_kind)
  VALUES(gen_random_uuid(),OLD.user_id,'not-dispatched',
    CASE WHEN OLD.subscription_level::text='premium' THEN 'premium' ELSE 'free' END,'lifecycle_cleanup');
  IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END
$enqueue$;
REVOKE ALL ON FUNCTION hivetag_brevo_test_internal.enqueue_lifecycle_cleanup() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER hivetag_staging_enqueue_lifecycle_cleanup
AFTER UPDATE OF email OR DELETE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION hivetag_brevo_test_internal.enqueue_lifecycle_cleanup();