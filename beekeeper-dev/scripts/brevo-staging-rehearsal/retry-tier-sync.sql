-- STAGING REHEARSAL ONLY: bounded retries for the existing linked pilot.
-- Deploy sync-brevo-tier-staging and update-marketing-consent versions from
-- this branch before scheduling the dispatcher. No production rollout.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pg_cron;
ALTER TABLE hivetag_brevo_test_internal.pilot ADD COLUMN simulate_failure_once boolean NOT NULL DEFAULT false;
ALTER TABLE public.hivetag_brevo_tier_jobs_staging
  ADD COLUMN attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count BETWEEN 0 AND 5),
  ADD COLUMN dispatched_at timestamptz,
  ADD COLUMN next_attempt_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  ADD COLUMN retryable boolean NOT NULL DEFAULT true,
  ADD COLUMN simulate_failure boolean NOT NULL DEFAULT false,
  ADD COLUMN last_failure text,
  ADD COLUMN last_failure_at timestamptz;
-- A single staging-pilot worker at a time. Cron and trigger dispatch use the
-- same transaction lock. Expired claims wait longer than the worker's
-- maximum runtime, then receive a fresh one-use token on retry.
CREATE FUNCTION hivetag_brevo_test_internal.dispatch_retry()
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog
AS $$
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

  SELECT j.job_id,j.user_id,j.attempt_count INTO v_job
  FROM public.hivetag_brevo_tier_jobs_staging j
  JOIN hivetag_brevo_test_internal.pilot t ON t.user_id=j.user_id
  WHERE j.attempt_count < 5 AND j.next_attempt_at <= clock_timestamp()
    AND ((j.status='pending' AND j.dispatched_at IS NULL)
      OR (j.status IN ('failed','dispatch_failed') AND j.retryable))
  ORDER BY j.created_at DESC,j.job_id DESC LIMIT 1 FOR UPDATE OF j SKIP LOCKED;
  IF NOT FOUND THEN RETURN; END IF;

  -- A newer job supersedes older unsent or failed work; every dispatched
  -- job reads live consent and tier again. Retain last_failure for review.
  UPDATE public.hivetag_brevo_tier_jobs_staging
  SET status='skipped',outcome='superseded',finished_at=clock_timestamp(),retryable=false
  WHERE user_id=v_job.user_id AND job_id<>v_job.job_id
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
$$;
REVOKE ALL ON FUNCTION hivetag_brevo_test_internal.dispatch_retry() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION hivetag_brevo_test_internal.enqueue_tier_sync()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM hivetag_brevo_test_internal.pilot WHERE user_id=NEW.user_id)
    OR NEW.brevo_contact_id IS NULL OR NEW.marketing_email_consent IS NULL
    OR NEW.subscription_level::text NOT IN ('free','premium') THEN RETURN NEW; END IF;
  INSERT INTO public.hivetag_brevo_tier_jobs_staging(job_id,user_id,token_hash,target_level)
    VALUES(gen_random_uuid(),NEW.user_id,'not-dispatched',NEW.subscription_level::text);
  -- Cron picks up work even if immediate dispatch fails. Do not undo the
  -- durable insert when dispatch fails.
  BEGIN
    PERFORM hivetag_brevo_test_internal.dispatch_retry();
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'HiveTag staging retry dispatcher will retry queued work';
  END;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION hivetag_brevo_test_internal.enqueue_tier_sync() FROM PUBLIC, anon, authenticated;

DROP TRIGGER trg_hivetag_brevo_tier_staging ON public.profiles;
CREATE TRIGGER trg_hivetag_brevo_tier_staging
AFTER UPDATE OF subscription_level,marketing_email_consent,marketing_email_consent_updated_at ON public.profiles
FOR EACH ROW WHEN (OLD.subscription_level IS DISTINCT FROM NEW.subscription_level
  OR OLD.marketing_email_consent IS DISTINCT FROM NEW.marketing_email_consent
  OR OLD.marketing_email_consent_updated_at IS DISTINCT FROM NEW.marketing_email_consent_updated_at)
EXECUTE FUNCTION hivetag_brevo_test_internal.enqueue_tier_sync();
COMMIT;
-- After both Edge Functions are deployed:
-- SELECT cron.schedule('hivetag-brevo-staging-retry','10 seconds','SELECT hivetag_brevo_test_internal.dispatch_retry();');
