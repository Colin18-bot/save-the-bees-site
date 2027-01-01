import test from 'node:test';
import assert from 'node:assert/strict';
import { sweepProductionMemberships } from './lifecycle-cleanup.mjs';

const first='member1@example.invalid';
const second='member2@example.invalid';
const third='member3@example.invalid';
const defaults={SUPABASE_URL:'https://uihngfpmoasnofyrvpmw.supabase.co',BREVO_FREE_LIST_ID:'3',
  BREVO_PREMIUM_LIST_ID:'4',BREVO_HIVETAG_SYNC_WRITE_ENABLED:"true",BREVO_HIVETAG_SYNC_API_KEY:'mock-only'};
const contact=(id,email,listIds,extra={})=>({id,email,listIds,emailBlacklisted:false,
  listUnsubscribed:[],attributes:{NAME:'mock'},...extra});
const active=(email,extra={})=>({kind:'found',profileEmail:email,authEmail:email,
  authConfirmed:true,active:true,consent:true,consentEvidenceValid:true,level:'free',...extra});
const missing={kind:'missing'};
function harness(initial,profileLookup,options={}) {
  const state=new Map(initial.map(c=>[c.id,structuredClone(c)]));
  const saved=new Set();
  const writes=[];let calls=0,lookups=0;
  const response=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{'Content-Type':'application/json'}});
  const fetcher=async (url,req)=>{
    calls++;
    const u=new URL(url);assert.equal(u.origin,'https://api.brevo.com');
    assert.equal(req.headers['api-key'],'mock-only');
    const match=u.pathname.match(/^\/v3\/contacts\/lists\/(\d+)\/contacts$/);
    if(match){
      assert.equal(req.method,'GET');
      const list=Number(match[1]);assert([3,4].includes(list));
      const all=[...state.values()].filter(c=>c.listIds.includes(list)).sort((a,b)=>a.id-b.id);
      const offset=Number(u.searchParams.get('offset')), limit=Number(u.searchParams.get('limit'));
      const page=all.slice(offset,offset+limit);
      return response({contacts:page,count:options.badPagination&&list===4&&offset>0?all.length+1:all.length});
    }
    const id=Number(u.pathname.match(/^\/v3\/contacts\/(\d+)$/)?.[1]);
    assert(Number.isInteger(id));assert.equal(u.searchParams.get('identifierType'),'contact_id');
    const c=state.get(id);
    if(req.method==='GET') return c?response(c):response({},404);
    assert.equal(req.method,'PUT');
    const body=JSON.parse(req.body);
    assert.deepEqual(Object.keys(body),['unlinkListIds']);
    assert(body.unlinkListIds.every(i=>[3,4].includes(i)));
    writes.push({id,body});
    if(options.failPut) return response({},503);
    c.listIds=c.listIds.filter(i=>!body.unlinkListIds.includes(i));
    return new Response(null,{status:204});
  };
  const run=(opts={})=>sweepProductionMemberships({
    mode:'repair',pageSize:1,isPreviouslyManaged:async email=>[first,second,third].includes(email),assertWriteEnabled:async()=>true,
    suppressionStore:{has:async email=>saved.has(email),record:async email=>{if(options.failRecord)throw Error("ledger unavailable");saved.add(email);}},env:k=>({...defaults,...(opts.env||{})})[k],fetcher,
    lookup:async email=>profileLookup(email,++lookups),...opts,
    // Never permit a mocked 'env' object to bypass the enforced defaults.
    env:k=>({...defaults,...(opts.env||{})})[k]
  });
  return {run,writes,state,saved,calls:()=>calls};
}
test('deleted HiveTag profile: unlink only production lists, retain contact and other lists',async()=>{
  const h=harness([contact(10,first,[2,8,3,4,11])],()=>missing);
  const r=await h.run();
  assert.equal(r.repaired,1);assert.deepEqual(h.state.get(10).listIds,[2,8,11]);
  assert.deepEqual(h.writes,[{id:10,body:{unlinkListIds:[3,4]}}]);
});
test('email changed: old address removed, current verified address remains untouched',async()=>{
  const h=harness([contact(10,first,[3,8]),contact(3,second,[3])],
    email=>email===first?missing:active(second));
  const r=await h.run();assert.equal(r.eligible,1);assert.equal(r.repaired,1);
  assert.deepEqual(h.state.get(10).listIds,[8]);assert.deepEqual(h.state.get(3).listIds,[3]);
});
test('email change never rewrites contact email or creates new contact',async()=>{
  const h=harness([contact(10,first,[4])],()=>missing);
  await h.run();assert.equal(h.state.get(10).email,first);assert.equal(h.state.size,1);
});
test('opted-out or unconfirmed profile cannot remain on staging marketing lists',async()=>{
  const h=harness([contact(10,first,[3]),contact(3,second,[4])],
    email=>active(email,email===first?{consent:false}:{authConfirmed:false}));
  assert.equal((await h.run()).repaired,2);
});
test('profile now re-registered and eligible at old address must not be removed',async()=>{
  const h=harness([contact(10,first,[3])],()=>active(first));
  assert.equal((await h.run()).eligible,1);assert.equal(h.writes.length,0);
});
test('audit is read-only even if stale contacts were found',async()=>{
  const h=harness([contact(10,first,[3])],()=>missing);
  const r=await h.run({mode:'audit'});assert.equal(r.stale,1);assert.equal(r.repaired,0);
  assert.equal(h.writes.length,0);
});
test('wrong environment or staging list IDs fail before any external call',async()=>{
  const h=harness([],()=>missing);
  await assert.rejects(h.run({env:{SUPABASE_URL:'https://ifftieqpxlychzrqetto.supabase.co'}}),/Wrong production/);
  await assert.rejects(h.run({env:{BREVO_FREE_LIST_ID:'11',BREVO_PREMIUM_LIST_ID:'12'}}),/Wrong production/);
  assert.equal(h.calls(),0);
});
test('unmanaged address on production list blocks repair and is not queried or modified',async()=>{
  const h=harness([contact(10,first,[3]),contact(3,'outside@example.invalid',[4])],email=>{
    assert.notEqual(email,'outside@example.invalid');return missing;
  });
  const r=await h.run();assert.equal(r.unexpected,1);assert.equal(h.writes.length,0);
});
test('database read failure or ambiguous result aborts before any mutation',async()=>{
  for(const lookup of [()=>{throw Error('database unavailable')},()=>null]) {
    const h=harness([contact(10,first,[3])],lookup);
    await assert.rejects(h.run(),/database unavailable|Unverified profile/);
    assert.equal(h.writes.length,0);
  }
});
test('list-level unsubscribe evidence is recorded before unlink',async()=>{
  const h=harness([contact(10,first,[3,8],{listUnsubscribed:[3]})],()=>missing);
  const r=await h.run();assert.equal(r.repaired,1);assert.equal(h.writes.length,1);assert(h.saved.has(first));
});
test('global blacklist is not altered by list cleanup',async()=>{
  const h=harness([contact(10,first,[3,8],{emailBlacklisted:true})],()=>missing);
  const r=await h.run();assert.equal(r.repaired,1);assert.equal(h.state.get(10).emailBlacklisted,true);
});
test('pagination includes all contacts and deduplicates contacts in both lists',async()=>{
  const h=harness([contact(10,first,[3,4]),contact(3,second,[3]),contact(4,third,[4])],()=>missing);
  const r=await h.run();assert.equal(r.scanned,3);assert.equal(r.repaired,3);assert.equal(h.writes.length,3);
});
test('unstable pagination aborts without writes',async()=>{
  const h=harness([contact(10,first,[3,4]),contact(3,second,[4])],()=>missing,{badPagination:true});
  await assert.rejects(h.run(),/Incomplete or unstable list pagination/);
  assert.equal(h.writes.length,0);
});
test('fresh opt-in before repair is respected',async()=>{
  const h=harness([contact(10,first,[3])],(email,n)=>n===1?missing:active(email));
  const r=await h.run();assert.equal(r.changedDuringCheck,1);assert.equal(h.writes.length,0);
});
test('Brevo outage does not silently mark cleanup as successful',async()=>{
  const h=harness([contact(10,first,[3,8])],()=>missing,{failPut:true});
  await assert.rejects(h.run(),/HTTP 503/);assert.deepEqual(h.state.get(10).listIds,[3,8]);
});

test('failed suppression record prevents removal',async()=>{
 const h=harness([contact(10,first,[3,8],{listUnsubscribed:[3]})],()=>missing,{failRecord:true});
 await assert.rejects(h.run(),/ledger unavailable/);assert.equal(h.writes.length,0);
});
test('write feature flag off stops cleanup before any Brevo request',async()=>{
 const h=harness([contact(10,first,[3])],()=>missing);
 await assert.rejects(h.run({env:{BREVO_HIVETAG_SYNC_WRITE_ENABLED:"false"}}),/writes disabled/);assert.equal(h.calls(),0);
});
