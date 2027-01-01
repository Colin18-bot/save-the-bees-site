DO $guard$ BEGIN IF to_regclass('hivetag_brevo_test_internal.pilot') IS NULL THEN RAISE EXCEPTION 'Not staging pilot'; END IF; END $guard$;
ALTER TABLE public.hivetag_brevo_tier_jobs_staging
ADD COLUMN job_kind text NOT NULL DEFAULT 'reconcile'
CHECK (job_kind IN ('reconcile','lifecycle_audit','lifecycle_cleanup'));