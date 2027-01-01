-- STAGING ONLY: enroll one fresh, email-confirmed registration pilot.
-- Does not alter Supabase Auth triggers, registration UI or Stripe.
BEGIN;
CREATE TABLE hivetag_brevo_test_internal.registration_allowlist (
  email text PRIMARY KEY CHECK (email=lower(btrim(email)))
);
ALTER TABLE hivetag_brevo_test_internal.registration_allowlist ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE hivetag_brevo_test_internal.registration_allowlist FROM PUBLIC,anon,authenticated;
INSERT INTO hivetag_brevo_test_internal.registration_allowlist(email)
VALUES ('cchorley19+hivetagtest2@gmail.com');

CREATE FUNCTION hivetag_brevo_test_internal.discover_registration_pilots()
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog
AS $$
BEGIN
  -- Only enroll explicitly allowlisted, confirmed, matching Auth/profile
  -- email pairs with an explicit boolean preference. No existing users
  -- or production lists are backfilled.
  WITH added AS (
    INSERT INTO hivetag_brevo_test_internal.pilot(user_id)
    SELECT p.user_id FROM public.profiles p
    JOIN auth.users u ON u.id=p.user_id
    JOIN hivetag_brevo_test_internal.registration_allowlist a ON a.email=lower(u.email)
    WHERE lower(p.email::text)=a.email
      AND u.email_confirmed_at IS NOT NULL
      AND p.marketing_email_consent IS NOT NULL
      AND p.subscription_level::text IN ('free','premium')
    ON CONFLICT (user_id) DO NOTHING RETURNING user_id
  )
  INSERT INTO public.hivetag_brevo_tier_jobs_staging(job_id,user_id,token_hash,target_level)
  SELECT gen_random_uuid(),p.user_id,'not-dispatched',p.subscription_level::text
  FROM added a JOIN public.profiles p ON p.user_id=a.user_id;
END;
$$;
REVOKE ALL ON FUNCTION hivetag_brevo_test_internal.discover_registration_pilots() FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION hivetag_brevo_test_internal.enqueue_tier_sync()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM hivetag_brevo_test_internal.pilot WHERE user_id=NEW.user_id)
    OR NEW.marketing_email_consent IS NULL
    OR NEW.subscription_level::text NOT IN ('free','premium') THEN RETURN NEW; END IF;
  INSERT INTO public.hivetag_brevo_tier_jobs_staging(job_id,user_id,token_hash,target_level)
    VALUES(gen_random_uuid(),NEW.user_id,'not-dispatched',NEW.subscription_level::text);
  BEGIN
    PERFORM hivetag_brevo_test_internal.dispatch_retry();
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'HiveTag staging retry dispatcher will retry queued work';
  END;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION hivetag_brevo_test_internal.enqueue_tier_sync() FROM PUBLIC,anon,authenticated;

CREATE FUNCTION hivetag_brevo_test_internal.registration_and_retry()
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog
AS $$
BEGIN
  PERFORM hivetag_brevo_test_internal.discover_registration_pilots();
  PERFORM hivetag_brevo_test_internal.dispatch_retry();
END;
$$;
REVOKE ALL ON FUNCTION hivetag_brevo_test_internal.registration_and_retry() FROM PUBLIC,anon,authenticated;
COMMIT;
-- After the updated staging worker and consent function have been deployed:
-- SELECT cron.schedule('hivetag-brevo-staging-retry','* * * * *','SELECT hivetag_brevo_test_internal.registration_and_retry();');
