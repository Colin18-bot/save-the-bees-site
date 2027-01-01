-- REVIEW ONLY. Separate approval required to install account/consent event hooks.
-- Not part of the inactive installation. No worker is enabled by this script.
do $$begin
 if current_setting('hivetag.brevo_install_project',true) is distinct from 'uihngfpmoasnofyrvpmw'
    or to_regnamespace('hivetag_brevo_test_internal') is not null
    or to_regnamespace('hivetag_brevo_prod') is null then raise exception 'Production activation guard refused'; end if;
end$$;

-- Auth is the authoritative email. This AFTER trigger is deliberately ordered
-- after existing on_auth_user_email_change, which copies the address to profiles.
-- Reset even when the browser had already edited profiles.email to the new value.
create function hivetag_brevo_prod.auth_email_changed() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if lower(btrim(NEW.email)) is not distinct from lower(btrim(OLD.email)) then return NEW; end if;
 update public.profiles p set
    brevo_contact_id=null,
    marketing_email_consent=case when p.marketing_email_consent is false then false else null end,
    marketing_email_consent_version=case when p.marketing_email_consent is false then p.marketing_email_consent_version else null end,
    marketing_email_consent_source=case when p.marketing_email_consent is false then p.marketing_email_consent_source else null end,
    marketing_email_consent_updated_at=case when p.marketing_email_consent is false then p.marketing_email_consent_updated_at else null end
 where p.user_id=NEW.id;
 begin
   perform hivetag_brevo_prod.enqueue('cleanup');
 exception when others then raise warning 'HiveTag Brevo cleanup enqueue unavailable; scheduled discovery will retry';
 end;
 return NEW;
end $$;

create function hivetag_brevo_prod.profile_event() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
declare uid uuid; managed boolean;
begin
 if TG_OP='DELETE' then
   uid:=OLD.user_id;
   if OLD.brevo_contact_id is not null or exists(select 1 from hivetag_brevo_prod.ownership where owner_user_id=uid) then perform hivetag_brevo_prod.enqueue('cleanup'); end if;
   return OLD;
 end if;
 uid:=NEW.user_id;
 managed:=NEW.brevo_contact_id is not null or exists(select 1 from hivetag_brevo_prod.ownership where owner_user_id=uid);
 if TG_OP='INSERT' then
   if NEW.marketing_email_consent is true then perform hivetag_brevo_prod.enqueue('reconcile',uid); end if;
   return NEW;
 end if;
 if NEW.marketing_email_consent is distinct from OLD.marketing_email_consent
    or NEW.marketing_email_consent_updated_at is distinct from OLD.marketing_email_consent_updated_at
    or NEW.subscription_level is distinct from OLD.subscription_level
    or lower(btrim(NEW.email::text)) is distinct from lower(btrim(OLD.email::text)) then
   if NEW.marketing_email_consent is true or OLD.marketing_email_consent is true or managed then perform hivetag_brevo_prod.enqueue('reconcile',uid); end if;
   if managed and lower(btrim(NEW.email::text)) is distinct from lower(btrim(OLD.email::text)) then perform hivetag_brevo_prod.enqueue('cleanup'); end if;
 end if;
 return NEW;
exception when others then
 raise warning 'HiveTag Brevo queue unavailable; scheduled discovery will retry';
 if TG_OP='DELETE' then return OLD; else return NEW; end if;
end $$;
revoke all on function hivetag_brevo_prod.auth_email_changed(),hivetag_brevo_prod.profile_event() from public,anon,authenticated,service_role;
create trigger zz_hivetag_brevo_auth_email_changed after update of email on auth.users
for each row execute function hivetag_brevo_prod.auth_email_changed();
create trigger hivetag_brevo_profile_events after insert or delete or update of email, subscription_level, marketing_email_consent, marketing_email_consent_updated_at on public.profiles
for each row execute function hivetag_brevo_prod.profile_event();
