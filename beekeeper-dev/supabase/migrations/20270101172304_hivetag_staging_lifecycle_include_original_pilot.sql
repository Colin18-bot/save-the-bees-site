CREATE OR REPLACE FUNCTION hivetag_brevo_test_internal.enqueue_lifecycle_cleanup()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog
AS $enqueue$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM hivetag_brevo_test_internal.pilot t WHERE t.user_id=OLD.user_id)
     OR (lower(OLD.email::text) IS DISTINCT FROM 'cchorley19+hivetagtest1@gmail.com'
         AND NOT EXISTS (SELECT 1 FROM hivetag_brevo_test_internal.registration_allowlist a WHERE a.email=lower(OLD.email::text))) THEN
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
