-- STAGING REHEARSAL ONLY. Do not run against production.
-- Uses pg_net (already installed on HiveTag Staging).
-- The pilot table must be explicitly populated with the dedicated test account.
BEGIN;

CREATE SCHEMA hivetag_brevo_test_internal;
REVOKE ALL ON SCHEMA hivetag_brevo_test_internal FROM PUBLIC, anon, authenticated;
CREATE TABLE hivetag_brevo_test_internal.pilot (
  user_id uuid PRIMARY KEY
);
ALTER TABLE hivetag_brevo_test_internal.pilot ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE hivetag_brevo_test_internal.pilot FROM PUBLIC, anon, authenticated;

CREATE TABLE public.hivetag_brevo_tier_jobs_staging (
  job_id uuid PRIMARY KEY,
  user_id uuid NOT NULL,
  token_hash text NOT NULL,
  target_level text NOT NULL CHECK (target_level IN ('free','premium')),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','processing','succeeded','skipped','failed','dispatch_failed')),
  outcome text,
  request_id bigint,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  started_at timestamptz,
  finished_at timestamptz
);
ALTER TABLE public.hivetag_brevo_tier_jobs_staging ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.hivetag_brevo_tier_jobs_staging FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE ON TABLE public.hivetag_brevo_tier_jobs_staging TO service_role;

CREATE FUNCTION hivetag_brevo_test_internal.enqueue_tier_sync()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_job uuid;
  v_token text;
  v_request bigint;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM hivetag_brevo_test_internal.pilot WHERE user_id = NEW.user_id
  ) OR NEW.brevo_contact_id IS NULL OR NEW.marketing_email_consent IS NOT TRUE
    OR NEW.subscription_level::text NOT IN ('free','premium') THEN
    RETURN NEW;
  END IF;

  v_job := gen_random_uuid();
  v_token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  INSERT INTO public.hivetag_brevo_tier_jobs_staging(job_id,user_id,token_hash,target_level)
  VALUES(v_job,NEW.user_id,encode(sha256(convert_to(v_token,'UTF8')),'hex'),NEW.subscription_level::text);
  BEGIN
    SELECT net.http_post(
      url := 'https://ifftieqpxlychzrqetto.supabase.co/functions/v1/sync-brevo-tier-staging',
      body := jsonb_build_object('jobId',v_job,'token',v_token),
      headers := jsonb_build_object('Content-Type','application/json'),
      timeout_milliseconds := 30000
    ) INTO v_request;
    UPDATE public.hivetag_brevo_tier_jobs_staging SET request_id=v_request WHERE job_id=v_job;
  EXCEPTION WHEN OTHERS THEN
    UPDATE public.hivetag_brevo_tier_jobs_staging
      SET status='dispatch_failed', outcome='dispatch_failed', finished_at=clock_timestamp()
      WHERE job_id=v_job;
  END;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Marketing integration must not break a billing or manual profile change.
  RAISE WARNING 'HiveTag staging tier sync could not be queued';
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION hivetag_brevo_test_internal.enqueue_tier_sync() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_hivetag_brevo_tier_staging
AFTER UPDATE OF subscription_level ON public.profiles
FOR EACH ROW WHEN (OLD.subscription_level IS DISTINCT FROM NEW.subscription_level)
EXECUTE FUNCTION hivetag_brevo_test_internal.enqueue_tier_sync();

COMMIT;

-- Enable ONLY one confirmed consenting, linked staging profile by inserting its
-- verified user_id into hivetag_brevo_test_internal.pilot in a separate operation.
-- The Edge Function independently checks the staging project, exact test
-- address and list IDs 11/12. The token is one-time, hashed at rest, expires
-- on claim after 15 minutes. No campaign send, Stripe call or production access.
-- This deliberately does not implement automated retries; do not ship to production.
