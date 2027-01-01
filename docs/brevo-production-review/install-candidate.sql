-- REVIEW ONLY. Do not run on production before express installation approval.
-- Install inactive. Does not enable pg_cron, dispatch HTTP, create contacts, or attach triggers.
do $guard$
begin
  if current_setting('hivetag.brevo_install_project',true) is distinct from 'uihngfpmoasnofyrvpmw'
     or to_regnamespace('hivetag_brevo_test_internal') is not null
     or to_regclass('public.hivetag_brevo_tier_jobs_staging') is not null then
    raise exception 'Production installation guard refused';
  end if;
end $guard$;
create schema hivetag_brevo_prod;
revoke all on schema hivetag_brevo_prod from public,anon,authenticated,service_role;
grant usage on schema hivetag_brevo_prod to service_role;

create table hivetag_brevo_prod.control (
  singleton boolean primary key default true check(singleton),
  mode text not null default 'disabled' check(mode in ('disabled','audit','pilot','live')),
  pilot_user_id uuid,
  batch_limit integer not null default 5 check(batch_limit between 1 and 20),
  last_cleanup_enqueued timestamptz,
  check(mode <> 'pilot' or pilot_user_id is not null)
);
insert into hivetag_brevo_prod.control(singleton) values(true);
create table hivetag_brevo_prod.jobs (
  job_id uuid primary key default gen_random_uuid(),
  kind text not null check(kind in ('reconcile','cleanup','inventory','preflight')),
  user_id uuid,
  status text not null default 'queued' check(status in ('queued','leased','processing','retry','succeeded','failed','resolved')),
  token_hash text,
  created_at timestamptz not null default clock_timestamp(),
  next_attempt_at timestamptz not null default clock_timestamp(),
  lease_until timestamptz,
  attempts integer not null default 0 check(attempts between 0 and 5),
  finished_at timestamptz,
  outcome jsonb,
  check((kind='reconcile')=(user_id is not null))
);
create unique index hivetag_brevo_one_queued on hivetag_brevo_prod.jobs(kind,coalesce(user_id,'00000000-0000-0000-0000-000000000000'::uuid)) where status='queued';
create index hivetag_brevo_dispatch on hivetag_brevo_prod.jobs(status,next_attempt_at,created_at);
create table hivetag_brevo_prod.observed (
  user_id uuid primary key,
  fingerprint text not null,
  enqueued_at timestamptz not null
);
create table hivetag_brevo_prod.ownership (
  email_hash text primary key check(email_hash ~ '^[0-9a-f]{64}$'),
  owner_user_id uuid not null,
  contact_id text unique check(contact_id ~ '^[1-9][0-9]*$'),
  verified boolean not null default false,
  intent_job uuid not null,
  created_at timestamptz not null default clock_timestamp(),
  check(not verified or contact_id is not null)
);
create index hivetag_brevo_owner on hivetag_brevo_prod.ownership(owner_user_id);
create table hivetag_brevo_prod.suppressions (
  email_hash text primary key check(email_hash ~ '^[0-9a-f]{64}$'),
  reason text not null check(reason in ('global','list')),
  first_seen_at timestamptz not null default clock_timestamp()
);
alter table hivetag_brevo_prod.control enable row level security;
alter table hivetag_brevo_prod.jobs enable row level security;
alter table hivetag_brevo_prod.observed enable row level security;
alter table hivetag_brevo_prod.ownership enable row level security;
alter table hivetag_brevo_prod.suppressions enable row level security;
revoke all on all tables in schema hivetag_brevo_prod from public,anon,authenticated,service_role;

create function hivetag_brevo_prod.hash(v text) returns text
language sql immutable strict set search_path=pg_catalog
as $$select encode(sha256(convert_to(v,'UTF8')),'hex')$$;

-- Consistent authoritative profile/auth snapshot. No raw metadata or password data.
create function hivetag_brevo_prod.member(p_id uuid) returns jsonb
language sql stable set search_path=pg_catalog
as $$
 select jsonb_build_object(
  'userId',p.user_id,'email',p.email::text,'authEmail',u.email,
  'authConfirmed',coalesce(u.email_confirmed_at is not null,false),
  'authConfirmedAt',u.email_confirmed_at,'active',u.id is not null and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now()),
  'consent',p.marketing_email_consent,'consentUpdatedAt',p.marketing_email_consent_updated_at,
  'consentSource',p.marketing_email_consent_source,'consentVersion',p.marketing_email_consent_version,
  'consentEvidenceValid',coalesce(p.marketing_email_consent_updated_at is not null and p.marketing_email_consent_version='v1'
      and p.marketing_email_consent_source in ('registration','existing_user_popup','settings'),false),
  'level',p.subscription_level,'linkedId',p.brevo_contact_id,
  'rememberedSuppression',exists(select 1 from hivetag_brevo_prod.suppressions s where s.email_hash=hivetag_brevo_prod.hash(lower(btrim(p.email::text)))),
  'managed',exists(select 1 from hivetag_brevo_prod.ownership o where o.owner_user_id=p.user_id)
 )
 from public.profiles p left join auth.users u on u.id=p.user_id where p.user_id=p_id
$$;
create function hivetag_brevo_prod.eligible(m jsonb) returns boolean
language sql immutable set search_path=pg_catalog
as $$
 select coalesce((m->>'active')::boolean and (m->>'authConfirmed')::boolean and
 nullif(lower(btrim(m->>'email')),'')=lower(btrim(m->>'authEmail')) and
 (m->>'consent')::boolean and (m->>'consentEvidenceValid')::boolean and m->>'level' in ('free','premium'),false)
$$;
-- Fingerprint excludes the link and internal ledgers, which the worker may change itself.
create function hivetag_brevo_prod.fingerprint(m jsonb) returns text
language sql immutable set search_path=pg_catalog
as $$select hivetag_brevo_prod.hash((m-'linkedId'-'rememberedSuppression'-'managed')::text)$$;

create function hivetag_brevo_prod.enqueue(p_kind text,p_id uuid default null) returns void
language plpgsql set search_path=pg_catalog
as $$
declare c hivetag_brevo_prod.control%rowtype;
begin
 select * into strict c from hivetag_brevo_prod.control where singleton;
 if c.mode='disabled' then return; end if;
 if p_kind='reconcile' and (c.mode not in ('pilot','live') or (c.mode='pilot' and p_id is distinct from c.pilot_user_id)) then return; end if;
 if p_kind='cleanup' and c.mode not in ('pilot','live') then return; end if;
 insert into hivetag_brevo_prod.jobs(kind,user_id) values(p_kind,p_id) on conflict do nothing;
end $$;

-- Each tick discovers newly confirmed, consented accounts and rechecks managed accounts.
-- Bounded batches; explicit activation only. Stable fingerprints avoid repeated backfill.
create function hivetag_brevo_prod.discover() returns void
language plpgsql set search_path=pg_catalog as $$
declare c hivetag_brevo_prod.control%rowtype; r record; m jsonb; fp text; n int:=0;
begin
 select * into strict c from hivetag_brevo_prod.control where singleton;
 if c.mode not in ('pilot','live') then return; end if;
 for r in select p.user_id from public.profiles p
  where (c.mode='live' or p.user_id=c.pilot_user_id)
   and (p.marketing_email_consent is true or p.brevo_contact_id is not null or exists(select 1 from hivetag_brevo_prod.ownership o where o.owner_user_id=p.user_id))
  order by p.user_id
 loop
  m:=hivetag_brevo_prod.member(r.user_id);
  if not hivetag_brevo_prod.eligible(m) and not coalesce((m->>'managed')::boolean,false) and m->>'linkedId' is null then continue; end if;
  fp:=hivetag_brevo_prod.fingerprint(m);
  if not exists(select 1 from hivetag_brevo_prod.observed o where o.user_id=r.user_id and o.fingerprint=fp and o.enqueued_at>clock_timestamp()-interval '1 day') then
    perform hivetag_brevo_prod.enqueue('reconcile',r.user_id);
    insert into hivetag_brevo_prod.observed(user_id,fingerprint,enqueued_at) values(r.user_id,fp,clock_timestamp())
      on conflict(user_id) do update set fingerprint=excluded.fingerprint,enqueued_at=excluded.enqueued_at;
    n:=n+1; if n>=c.batch_limit then exit; end if;
  end if;
 end loop;
 if c.last_cleanup_enqueued is null or c.last_cleanup_enqueued<clock_timestamp()-interval '1 day' then
   perform hivetag_brevo_prod.enqueue('cleanup');
   update hivetag_brevo_prod.control set last_cleanup_enqueued=clock_timestamp() where singleton;
 end if;
end $$;

-- Generate a serial short-lived, single-job token (not a long-lived service key).
create function hivetag_brevo_prod.lease_one() returns jsonb
language plpgsql set search_path=pg_catalog as $$
declare c hivetag_brevo_prod.control%rowtype; j hivetag_brevo_prod.jobs%rowtype; token text;
begin
 if not pg_try_advisory_xact_lock(20270101,304) then return null; end if;
 select * into strict c from hivetag_brevo_prod.control where singleton;
 if c.mode='disabled' then return null; end if;
 update hivetag_brevo_prod.jobs set status=case when attempts>=5 then 'failed' else 'retry' end,
  token_hash=null,lease_until=null,next_attempt_at=clock_timestamp()+interval '30 seconds',outcome=jsonb_build_object('code','lease_expired')
  where status in ('leased','processing') and lease_until<=clock_timestamp();
 if exists(select 1 from hivetag_brevo_prod.jobs where status in ('leased','processing')) then return null; end if;
 select * into j from hivetag_brevo_prod.jobs
  where status in ('queued','retry') and attempts<5 and next_attempt_at<=clock_timestamp()
   and (kind in ('inventory','preflight') or (c.mode in ('pilot','live') and (kind='cleanup' or (kind='reconcile' and (c.mode='live' or user_id=c.pilot_user_id)))))
  order by case kind when 'cleanup' then 0 when 'reconcile' then 1 else 2 end,created_at,job_id
  limit 1 for update skip locked;
 if not found then return null; end if;
 token:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
 update hivetag_brevo_prod.jobs set status='leased',attempts=attempts+1,token_hash=hivetag_brevo_prod.hash(token),lease_until=clock_timestamp()+interval '5 minutes' where job_id=j.job_id;
 return jsonb_build_object('jobId',j.job_id,'token',token);
end $$;

create function hivetag_brevo_prod.tick() returns void
language plpgsql set search_path=pg_catalog as $$
declare lease jsonb;
begin
 if not pg_try_advisory_xact_lock(20270101,305) then return; end if;
 perform hivetag_brevo_prod.discover();
 lease:=hivetag_brevo_prod.lease_one();
 if lease is null then return; end if;
 perform net.http_post(url:='https://uihngfpmoasnofyrvpmw.supabase.co/functions/v1/sync-brevo-production',
    body:=lease,headers:=jsonb_build_object('Content-Type','application/json'),timeout_milliseconds:=120000);
end $$;

-- The only privileged API implementation is private. The public invoker wrapper
-- is callable solely by service_role, and every action requires a valid job token.
create function hivetag_brevo_prod.worker(p_action text,p_job uuid,p_token text,p_args jsonb default '{}') returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare c hivetag_brevo_prod.control%rowtype; j hivetag_brevo_prod.jobs%rowtype; m jsonb; h text; cid text; existing hivetag_brevo_prod.ownership%rowtype; n int; result jsonb; allowed boolean; target uuid; v_status text;
begin
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return null; end if;
 select * into strict c from hivetag_brevo_prod.control where singleton;
 if p_action='claim' then
   if c.mode='disabled' then return null; end if;
   update hivetag_brevo_prod.jobs set status='processing'
    where job_id=p_job and token_hash=hivetag_brevo_prod.hash(p_token) and status='leased' and lease_until>clock_timestamp()
      and (kind in ('inventory','preflight') or (c.mode in ('pilot','live') and (kind='cleanup' or (kind='reconcile' and (c.mode='live' or user_id=c.pilot_user_id)))))
    returning * into j;
   if not found then return null; end if;
   return jsonb_build_object('kind',j.kind,'userId',j.user_id,'mode',c.mode);
 end if;
 select * into j from hivetag_brevo_prod.jobs where job_id=p_job and token_hash=hivetag_brevo_prod.hash(p_token)
   and status='processing' and lease_until>clock_timestamp() for update;
 if not found then raise exception 'Invalid processing lease'; end if;
 allowed:=c.mode in ('pilot','live') and (j.kind='cleanup' or (j.kind='reconcile' and (c.mode='live' or j.user_id=c.pilot_user_id)));
 if p_action='finish' then
   v_status:=p_args->>'status';
   if v_status not in ('succeeded','failed','retry') or v_status is null then raise exception 'Invalid outcome'; end if;
   update hivetag_brevo_prod.jobs set status=case when v_status='retry' and attempts>=5 then 'failed' else v_status end,
      outcome=coalesce(p_args->'outcome','{}'::jsonb), token_hash=null,lease_until=null,finished_at=clock_timestamp(),
      next_attempt_at=clock_timestamp()+make_interval(secs=>(30*power(2,attempts))::double precision) where job_id=j.job_id;
   return 'true'::jsonb;
 end if;
 if c.mode='disabled' then raise exception 'Worker disabled'; end if;
 if p_action='write_enabled' then return to_jsonb(allowed); end if;
 if p_action='read_user' and j.kind='reconcile' then
   m:=hivetag_brevo_prod.member(j.user_id);
   return jsonb_build_object('member',m,'fingerprint',hivetag_brevo_prod.fingerprint(m),'eligible',hivetag_brevo_prod.eligible(m));
 end if;
 if p_action='snapshot' and j.kind in ('inventory','preflight') then
   select count(*) into n from public.profiles; if n>10000 then raise exception 'Snapshot exceeds safety bound'; end if;
   select coalesce(jsonb_agg(hivetag_brevo_prod.member(p.user_id) order by p.user_id),'[]'::jsonb) into result from public.profiles p;
   return jsonb_build_object('count',n,'profiles',result,'outstanding',(select count(*) from hivetag_brevo_prod.jobs q where q.job_id<>j.job_id and q.kind in ('reconcile','cleanup') and q.status not in ('succeeded','resolved')),
    'unresolvedOwnership',(select count(*) from hivetag_brevo_prod.ownership where not verified));
 end if;
 h:=p_args->>'hash';
 if p_action in ('suppression_has','suppression_record','is_owned','prepare','finalize') and (h is null or h !~ '^[0-9a-f]{64}$') then raise exception 'Invalid identity hash'; end if;
 if p_action='lookup' and j.kind in ('cleanup','reconcile') then
   if nullif(btrim(p_args->>'email'),'') is null then raise exception 'Invalid email lookup'; end if;
   select count(*) into n from public.profiles p where lower(btrim(p.email::text))=lower(btrim(p_args->>'email'));
   if n>1 then raise exception 'Ambiguous profile'; end if;
   select p.user_id into target from public.profiles p where lower(btrim(p.email::text))=lower(btrim(p_args->>'email'));
   return hivetag_brevo_prod.member(target);
 end if;
 if p_action='suppression_has' then return to_jsonb(exists(select 1 from hivetag_brevo_prod.suppressions s where s.email_hash=h)); end if;
 if p_action='is_owned' then
    return to_jsonb(exists(select 1 from hivetag_brevo_prod.ownership o where o.email_hash=h and o.contact_id=p_args->>'contactId' and o.verified and (c.mode<>'pilot' or o.owner_user_id=c.pilot_user_id)));
 end if;
 if p_action='suppression_record' and allowed then
   if p_args->>'reason' not in ('global','list') then raise exception 'Invalid suppression reason'; end if;
   insert into hivetag_brevo_prod.suppressions(email_hash,reason) values(h,p_args->>'reason') on conflict do nothing;
   return 'true'::jsonb;
 end if;
 if p_action in ('prepare','finalize') and allowed and j.kind='reconcile' then
   m:=hivetag_brevo_prod.member(j.user_id);
   cid:=p_args->>'contactId';
   if cid is not null and cid !~ '^[1-9][0-9]*$' then raise exception 'Invalid contact id'; end if;
   select * into existing from hivetag_brevo_prod.ownership o where o.email_hash=h for update;
   if found and (existing.owner_user_id<>j.user_id or (existing.contact_id is not null and existing.contact_id is distinct from cid)
      or (not existing.verified and existing.intent_job<>j.job_id and cid is not null)) then raise exception 'Ownership conflict requires review'; end if;
   if p_action='prepare' then
     if m is null or hivetag_brevo_prod.fingerprint(m) is distinct from p_args->>'fingerprint'
        or hivetag_brevo_prod.hash(lower(btrim(m->>'email'))) is distinct from h
        or m->>'linkedId' is distinct from p_args->>'linkedId' then return 'false'::jsonb; end if;
     if not hivetag_brevo_prod.eligible(m) and not exists(select 1 from hivetag_brevo_prod.ownership o where o.email_hash=h and o.verified and o.owner_user_id=j.user_id and o.contact_id=cid) then return 'false'::jsonb; end if;
     insert into hivetag_brevo_prod.ownership(email_hash,owner_user_id,contact_id,intent_job) values(h,j.user_id,cid,j.job_id)
       on conflict(email_hash) do update set intent_job=excluded.intent_job;
     return 'true'::jsonb;
   end if;
   if cid is null then raise exception 'Missing verified contact id'; end if;
   if not found and (not hivetag_brevo_prod.eligible(m) or m is null or hivetag_brevo_prod.fingerprint(m) is distinct from p_args->>'fingerprint' or hivetag_brevo_prod.hash(lower(btrim(m->>'email'))) is distinct from h) then return 'false'::jsonb; end if;
   insert into hivetag_brevo_prod.ownership(email_hash,owner_user_id,contact_id,verified,intent_job)
    values(h,j.user_id,cid,true,j.job_id)
    on conflict(email_hash) do update set contact_id=excluded.contact_id,verified=true;
   -- Keep the ledger even if a concurrent address change/deletion makes linking unsafe.
   if m is null or hivetag_brevo_prod.fingerprint(m) is distinct from p_args->>'fingerprint'
       or hivetag_brevo_prod.hash(lower(btrim(m->>'email'))) is distinct from h then
       perform hivetag_brevo_prod.enqueue('cleanup'); return 'false'::jsonb;
   end if;
   update public.profiles p set brevo_contact_id=cid where p.user_id=j.user_id and hivetag_brevo_prod.hash(lower(btrim(p.email::text)))=h
     and (p.brevo_contact_id is null or p.brevo_contact_id=cid);
   get diagnostics n=row_count; return to_jsonb(n=1);
 end if;
 raise exception 'Action not permitted';
end $$;

-- Private SECURITY DEFINER only; invoker wrapper cannot be called by anon/authenticated.
create function public.hivetag_brevo_prod_rpc(p_action text,p_job uuid,p_token text,p_args jsonb default '{}')
returns jsonb language plpgsql security invoker set search_path=pg_catalog as $$
begin
 if current_user<>'service_role' then raise exception 'Service role required'; end if;
 return hivetag_brevo_prod.worker(p_action,p_job,p_token,p_args);
end $$;
revoke all on all functions in schema hivetag_brevo_prod from public,anon,authenticated,service_role;
grant execute on function hivetag_brevo_prod.worker(text,uuid,text,jsonb) to service_role;
revoke all on function public.hivetag_brevo_prod_rpc(text,uuid,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.hivetag_brevo_prod_rpc(text,uuid,text,jsonb) to service_role;
