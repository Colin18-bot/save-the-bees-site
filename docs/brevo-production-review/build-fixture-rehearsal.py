"""Generate a transactional SQL-only fixture test. No real tables or HTTP calls.
Run generated SQL only on staging, not production. Rehearsal automatically rolls back.
"""
from pathlib import Path
import sys
base=Path(__file__).parent
def fixture(name):
    return (base/name).read_text().replace('hivetag_brevo_test_internal','hivetag_brevo_nonexistent_guard').replace('public.hivetag_brevo_tier_jobs_staging','public.hivetag_brevo_nonexistent_guard').replace('hivetag_brevo_prod','hivetag_brevo_fixture').replace('public.profiles','hivetag_brevo_fixture_data.profiles').replace('auth.users','hivetag_brevo_fixture_data.users').replace('uihngfpmoasnofyrvpmw','fictional-project').replace('net.http_post','hivetag_brevo_fixture_data.no_http')
setup="""
begin;
set local hivetag.brevo_install_project='fictional-project';
create schema hivetag_brevo_fixture_data;
create table hivetag_brevo_fixture_data.users(id uuid primary key,email text,email_confirmed_at timestamptz,deleted_at timestamptz,banned_until timestamptz);
create table hivetag_brevo_fixture_data.profiles(user_id uuid primary key,email text not null,subscription_level text not null default 'free',marketing_email_consent boolean,marketing_email_consent_updated_at timestamptz,marketing_email_consent_version text,marketing_email_consent_source text,brevo_contact_id text);
create function hivetag_brevo_fixture_data.no_http(url text,body jsonb,headers jsonb,timeout_milliseconds integer) returns bigint language plpgsql as $$begin raise exception 'HTTP forbidden in fixture'; end$$;
create function hivetag_brevo_fixture_data.sync_profile_email() returns trigger language plpgsql as $$begin update hivetag_brevo_fixture_data.profiles set email=new.email where user_id=new.id;return new;end$$;
create trigger on_auth_user_email_change after update of email on hivetag_brevo_fixture_data.users for each row execute function hivetag_brevo_fixture_data.sync_profile_email();
"""
test="""
do $test$
declare a uuid:='00000000-0000-4000-8000-000000000001'; b uuid:='00000000-0000-4000-8000-000000000002'; d uuid:='00000000-0000-4000-8000-000000000003'; l jsonb; job jsonb; m jsonb; res jsonb; jid uuid; token text; h text;
begin
 insert into hivetag_brevo_fixture_data.users values(a,'a@example.invalid',now(),null,null),(b,'b@example.invalid',null,null,null),(d,'d@example.invalid',now(),null,null);
 insert into hivetag_brevo_fixture_data.profiles(user_id,email,marketing_email_consent,marketing_email_consent_updated_at,marketing_email_consent_version,marketing_email_consent_source)
 values(a,'a@example.invalid',true,now(),'v1','registration'),(b,'b@example.invalid',true,now(),'v1','registration'),(d,'d@example.invalid',false,now(),'v1','settings');
 perform hivetag_brevo_fixture.discover();
 assert not exists(select 1 from hivetag_brevo_fixture.jobs),'disabled installation must not queue';
 assert hivetag_brevo_fixture.lease_one() is null,'disabled lease';
 assert hivetag_brevo_fixture.eligible(hivetag_brevo_fixture.member(a)),'confirmed opted-in eligible';
 assert not hivetag_brevo_fixture.eligible(hivetag_brevo_fixture.member(b)),'unconfirmed excluded';
 assert not hivetag_brevo_fixture.eligible(hivetag_brevo_fixture.member(d)),'declined excluded';
 assert not has_function_privilege('authenticated','public.hivetag_brevo_fixture_rpc(text,uuid,text,jsonb)','execute'),'client RPC blocked';
 assert not has_function_privilege('anon','hivetag_brevo_fixture.worker(text,uuid,text,jsonb)','execute'),'anonymous private RPC blocked';
 assert not has_table_privilege('service_role','hivetag_brevo_fixture.jobs','select'),'direct queue blocked';
 update hivetag_brevo_fixture.control set mode='audit';
 perform hivetag_brevo_fixture.enqueue('inventory');
 l:=hivetag_brevo_fixture.lease_one(); jid:=(l->>'jobId')::uuid; token:=l->>'token';
 assert l is not null,'audit lease';
 assert hivetag_brevo_fixture.worker('claim',jid,repeat('0',64),'{}') is null,'invalid token refused';
 job:=hivetag_brevo_fixture.worker('claim',jid,token,'{}');
 assert job->>'kind'='inventory','valid token claims once';
 assert hivetag_brevo_fixture.worker('claim',jid,token,'{}') is null,'replay blocked';
 assert hivetag_brevo_fixture.worker('write_enabled',jid,token,'{}')='false','audit cannot write';
 res:=hivetag_brevo_fixture.worker('snapshot',jid,token,'{}');
 assert (res->>'count')::int=3,'complete snapshot';
 assert hivetag_brevo_fixture.worker('finish',jid,token,'{"status":"succeeded","outcome":{"kind":"inventory"}}')='true','finish';
 update hivetag_brevo_fixture.control set mode='pilot',pilot_user_id=a,last_cleanup_enqueued=clock_timestamp();
 perform hivetag_brevo_fixture.discover();
 assert (select count(*) from hivetag_brevo_fixture.jobs where status='queued')=1,'pilot only';
 l:=hivetag_brevo_fixture.lease_one(); jid:=(l->>'jobId')::uuid;token:=l->>'token';
 assert hivetag_brevo_fixture.lease_one() is null,'single active lease';
 job:=hivetag_brevo_fixture.worker('claim',jid,token,'{}');
 assert job->>'userId'=a::text,'pilot correct';
 assert hivetag_brevo_fixture.worker('write_enabled',jid,token,'{}')='true','pilot can write';
 m:=hivetag_brevo_fixture.worker('read_user',jid,token,'{}');
 h:=hivetag_brevo_fixture.hash('a@example.invalid');
 assert hivetag_brevo_fixture.worker('prepare',jid,token,jsonb_build_object('hash',h,'fingerprint',m->>'fingerprint','linkedId',null,'contactId',null))='true','intent before create';
 assert exists(select 1 from hivetag_brevo_fixture.ownership where email_hash=h and not verified),'unverified intent';
 assert hivetag_brevo_fixture.worker('finalize',jid,token,jsonb_build_object('hash',h,'fingerprint',m->>'fingerprint','contactId','123'))='true','verified completion';
 assert (select brevo_contact_id from hivetag_brevo_fixture_data.profiles where user_id=a)='123','link stored';
 assert hivetag_brevo_fixture.worker('is_owned',jid,token,jsonb_build_object('hash',h,'contactId','123'))='true','ownership verified';
 assert hivetag_brevo_fixture.worker('suppression_record',jid,token,jsonb_build_object('hash',h,'reason','list'))='true','suppression recorded';
 assert hivetag_brevo_fixture.worker('suppression_has',jid,token,jsonb_build_object('hash',h))='true','durable suppression';
 update hivetag_brevo_fixture_data.profiles set marketing_email_consent=false where user_id=a;
 assert hivetag_brevo_fixture.worker('prepare',jid,token,jsonb_build_object('hash',h,'fingerprint',m->>'fingerprint','linkedId','123','contactId','123'))='false','fresh withdrawal blocks stale mutation';
 assert hivetag_brevo_fixture.worker('finish',jid,token,'{"status":"succeeded","outcome":{}}')='true','finalize lease';
 -- Email identity changes must reset affirmative, even after profile was pre-edited.
 update hivetag_brevo_fixture_data.profiles set marketing_email_consent=true,email='new@example.invalid' where user_id=a;
 update hivetag_brevo_fixture_data.users set email='new@example.invalid' where id=a;
 assert (select marketing_email_consent is null and brevo_contact_id is null from hivetag_brevo_fixture_data.profiles where user_id=a),'new email requires consent';
 update hivetag_brevo_fixture_data.users set email='declined-new@example.invalid' where id=d;
 assert (select marketing_email_consent is false from hivetag_brevo_fixture_data.profiles where user_id=d),'decline retained';
 assert exists(select 1 from hivetag_brevo_fixture.ownership where email_hash=h and verified),'old address retained for cleanup';
 update hivetag_brevo_fixture.control set mode='live';
 update hivetag_brevo_fixture_data.users set email_confirmed_at=now() where id=b;
 perform hivetag_brevo_fixture.discover();
 assert exists(select 1 from hivetag_brevo_fixture.jobs where user_id=b and kind='reconcile' and status='queued'),'confirmation discovered automatically';
 delete from hivetag_brevo_fixture_data.profiles where user_id=a;
 assert exists(select 1 from hivetag_brevo_fixture.jobs where kind='cleanup' and status='queued'),'delete cleanup queued';
 update hivetag_brevo_fixture.control set mode='disabled';
 assert hivetag_brevo_fixture.lease_one() is null,'kill switch stops dispatcher';
end $test$;
-- Exercise the actual service-only invoker wrapper, not just the inner SQL implementation.
update hivetag_brevo_fixture.control set mode='audit';
select hivetag_brevo_fixture.enqueue('preflight');
do $$declare l jsonb; begin l:=hivetag_brevo_fixture.lease_one(); assert l is not null; perform set_config('hivetag.fixture_lease',l::text,true); end$$;
set local role service_role;
do $$declare l jsonb:=current_setting('hivetag.fixture_lease')::jsonb; r jsonb; begin
 r:=public.hivetag_brevo_fixture_rpc('claim',(l->>'jobId')::uuid,l->>'token','{}'); assert r->>'kind'='preflight';
 assert public.hivetag_brevo_fixture_rpc('snapshot',(l->>'jobId')::uuid,l->>'token','{}')->>'count'='2';
 assert public.hivetag_brevo_fixture_rpc('finish',(l->>'jobId')::uuid,l->>'token','{"status":"succeeded","outcome":{}}')='true';
end$$;
reset role;
rollback;
select 'PASS: isolated fixture queue, auth lifecycle, permissions, lease, ownership, suppression and disabled controls; all rolled back' as result;
"""
print(setup+fixture('install-candidate.sql')+fixture('activation-candidate.sql')+test)
