-- REVIEW ONLY. Separate explicit approval for extension and cron activation.
-- Do not execute until initial read-only audit and pilot are approved.
do $$begin
 if current_setting('hivetag.brevo_install_project',true) is distinct from 'uihngfpmoasnofyrvpmw'
  or to_regnamespace('hivetag_brevo_test_internal') is not null
  or not exists(select 1 from hivetag_brevo_prod.control where singleton and mode in ('pilot','live'))
  then raise exception 'Scheduled sync not approved/active'; end if;
end$$;
create extension if not exists pg_cron with schema pg_catalog;
do $$begin
 if exists(select 1 from cron.job where jobname='hivetag-brevo-production-sync') then raise exception 'Named cron job already exists; review instead of replacing'; end if;
end$$;
select cron.schedule('hivetag-brevo-production-sync','* * * * *','select hivetag_brevo_prod.tick()');
