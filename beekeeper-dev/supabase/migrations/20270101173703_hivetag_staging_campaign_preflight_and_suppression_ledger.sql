DO $stage_guard$ BEGIN IF to_regclass('hivetag_brevo_test_internal.pilot') IS NULL OR to_regclass('public.hivetag_brevo_tier_jobs_staging') IS NULL THEN RAISE EXCEPTION 'Not staging pilot'; END IF; END $stage_guard$;
ALTER TABLE public.hivetag_brevo_tier_jobs_staging DROP CONSTRAINT hivetag_brevo_tier_jobs_staging_job_kind_check;
ALTER TABLE public.hivetag_brevo_tier_jobs_staging ADD CONSTRAINT hivetag_brevo_tier_jobs_staging_job_kind_check CHECK(job_kind IN ('reconcile','lifecycle_audit','lifecycle_cleanup','campaign_preflight'));
CREATE TABLE public.hivetag_brevo_suppressions_staging(
 email_hash text PRIMARY KEY CHECK(email_hash ~ '^[0-9a-f]{64}$'),
 reason text NOT NULL CHECK(reason IN ('global','list')),
 first_seen_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE public.hivetag_brevo_suppressions_staging ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.hivetag_brevo_suppressions_staging FROM PUBLIC, anon, authenticated;
GRANT SELECT,INSERT ON TABLE public.hivetag_brevo_suppressions_staging TO service_role;
