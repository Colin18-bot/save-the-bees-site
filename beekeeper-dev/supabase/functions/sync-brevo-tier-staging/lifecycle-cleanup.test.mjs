import test from 'node:test';
import assert from 'node:assert/strict';
import { sweepStagingMemberships } from './lifecycle-cleanup.mjs';

const first='cchorley19+hivetagtest1@gmail.com';
const second='cchorley19+hivetagtest2@gmail.com';
const third='cchorley19+hivetagtest3@gmail.com';
const defaults={SUPABASE_URL:'https://ifftieqpxlychzrqetto.supabase.co',BREVO_FREE_LIST_ID:'11',
  BREVO_PREMIUM_LIST_ID:'12',BREVO_STAGING_TEST_EMAIL:first,BREVO_API_KEY:'mock-only'};
const contact=(id,email,listIds,extra={})=>({id,email,listIds,emailBlacklisted:false,
  listUnsubscribed:[],attributes:{NAME:'mock'},...extra});
const active=(email,extra={})=>({kind:'found',profileEmail:email,authEmail:email,
  authConfirmed:true,active:true,consent:true,level:'free',...extra});
const missing={kind:'missing'};
function harness(initial,profileLookup,options={}) {
  const state=new Map(initial.map(c=>[c.id,structuredClone(c)]));
  const writes=[];let calls=0,lookups=0;
  const response=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{'Content-Type':'application/json'}});
  const fetcher=async (url,req)=>{
    calls++;
    const u=new URL(url);assert.equal(u.origin,'https://api.brevo.com');
    assert.equal(req.headers['api-key'],'mock-only');
    const match=u.pathname.match(/^\/v3\/contacts\/lists\/(\d+)\/contacts$/);
    if(match){
      assert.equal(req.method,'GET');
      const list=Number(match[1]);assert([11,12].includes(list));
      const all=[...state.values()].filter(c=>c.listIds.includes(list)).sort((a,b)=>a.id-b.id);
      const offset=Number(u.searchParams.get('offset')), limit=Number(u.searchParams.get('limit'));
      const page=all.slice(offset,offset+limit);
      return response({contacts:page,count:options.badPagination&&list===12&&offset>0?all.length+1:all.length});
    }
    const id=Number(u.pathname.match(/^\/v3\/contacts\/(\d+)$/)?.[1]);
    assert(Number.isInteger(id));assert.equal(u.searchParams.get('identifierType'),'contact_id');
    const c=state.get(id);
    if(req.method==='GET') return c?response(c):response({},404);
    assert.equal(req.method,'PUT');
    const body=JSON.parse(req.body);
    assert.deepEqual(Object.keys(body),['unlinkListIds']);
    assert(body.unlinkListIds.every(i=>[11,12].includes(i)));
    writes.push({id,body});
    if(options.failPut) return response({},503);
    c.listIds=c.listIds.filter(i=>!body.unlinkListIds.includes(i));
    return new Response(null,{status:204});
  };
  const run=(opts={})=>sweepStagingMemberships({
    mode:'repair',pageSize:1,env:k=>({...defaults,...(opts.env||{})})[k],fetcher,
    lookup:async email=>profileLookup(email,++lookups),...opts,
    // Never permit a mocked 'env' object to bypass the enforced defaults.
    env:k=>({...defaults,...(opts.env||{})})[k]
  });
  return {run,writes,state,calls:()=>calls};
}
test('deleted HiveTag profile: unlink only staging lists, retain contact and other lists',async()=>{
  const h=harness([contact(10,first,[2,8,11,12,3])],()=>missing);
  const r=await h.run();
  assert.equal(r.repaired,1);assert.deepEqual(h.state.get(10).listIds,[2,8,3]);
  assert.deepEqual(h.writes,[{id:10,body:{unlinkListIds:[11,12]}}]);
});
test('email changed: old address removed, current verified address remains untouched',async()=>{
  const h=harness([contact(10,first,[11,8]),contact(11,second,[11])],
    email=>email===first?missing:active(second));
  const r=await h.run();assert.equal(r.eligible,1);assert.equal(r.repaired,1);
  assert.deepEqual(h.state.get(10).listIds,[8]);assert.deepEqual(h.state.get(11).listIds,[11]);
});
test('email change never rewrites contact email or creates new contact',async()=>{
  const h=harness([contact(10,first,[12])],()=>missing);
  await h.run();assert.equal(h.state.get(10).email,first);assert.equal(h.state.size,1);
});
test('opted-out or unconfirmed profile cannot remain on staging marketing lists',async()=>{
  const h=harness([contact(10,first,[11]),contact(11,second,[12])],
    email=>active(email,email===first?{consent:false}:{authConfirmed:false}));
  assert.equal((await h.run()).repaired,2);
});
test('profile now re-registered and eligible at old address must not be removed',async()=>{
  const h=harness([contact(10,first,[11])],()=>active(first));
  assert.equal((await h.run()).eligible,1);assert.equal(h.writes.length,0);
});
test('audit is read-only even if stale contacts were found',async()=>{
  const h=harness([contact(10,first,[11])],()=>missing);
  const r=await h.run({mode:'audit'});assert.equal(r.stale,1);assert.equal(r.repaired,0);
  assert.equal(h.writes.length,0);
});
test('wrong environment or production list IDs fail before any external call',async()=>{
  const h=harness([],()=>missing);
  await assert.rejects(h.run({env:{SUPABASE_URL:'https://uihngfpmoasnofyrvpmw.supabase.co'}}),/Wrong staging/);
  await assert.rejects(h.run({env:{BREVO_FREE_LIST_ID:'3',BREVO_PREMIUM_LIST_ID:'4'}}),/Wrong staging/);
  assert.equal(h.calls(),0);
});
test('non-pilot address on staging list blocks repair and is not queried or modified',async()=>{
  const h=harness([contact(10,first,[11]),contact(11,'outside@example.invalid',[12])],email=>{
    assert.notEqual(email,'outside@example.invalid');return missing;
  });
  const r=await h.run();assert.equal(r.unexpected,1);assert.equal(h.writes.length,0);
});
test('database read failure or ambiguous result aborts before any mutation',async()=>{
  for(const lookup of [()=>{throw Error('database unavailable')},()=>null]) {
    const h=harness([contact(10,first,[11])],lookup);
    await assert.rejects(h.run(),/database unavailable|Unverified profile/);
    assert.equal(h.writes.length,0);
  }
});
test('list-level unsubscribe evidence is protected and requires review before repair',async()=>{
  const h=harness([contact(10,first,[11,8],{listUnsubscribed:[11]})],()=>missing);
  const r=await h.run();assert.equal(r.suppressionReview,1);assert.equal(h.writes.length,0);
});
test('global blacklist is not altered by list cleanup',async()=>{
  const h=harness([contact(10,first,[11,8],{emailBlacklisted:true})],()=>missing);
  const r=await h.run();assert.equal(r.repaired,1);assert.equal(h.state.get(10).emailBlacklisted,true);
});
test('pagination includes all contacts and deduplicates contacts in both lists',async()=>{
  const h=harness([contact(10,first,[11,12]),contact(11,second,[11]),contact(12,third,[12])],()=>missing);
  const r=await h.run();assert.equal(r.scanned,3);assert.equal(r.repaired,3);assert.equal(h.writes.length,3);
});
test('unstable pagination aborts without writes',async()=>{
  const h=harness([contact(10,first,[11,12]),contact(11,second,[12])],()=>missing,{badPagination:true});
  await assert.rejects(h.run(),/Incomplete or unstable list pagination/);
  assert.equal(h.writes.length,0);
});
test('fresh opt-in before repair is respected',async()=>{
  const h=harness([contact(10,first,[11])],(email,n)=>n===1?missing:active(email));
  const r=await h.run();assert.equal(r.changedDuringCheck,1);assert.equal(h.writes.length,0);
});
test('Brevo outage does not silently mark cleanup as successful',async()=>{
  const h=harness([contact(10,first,[11,8])],()=>missing,{failPut:true});
  await assert.rejects(h.run(),/HTTP 503/);assert.deepEqual(h.state.get(10).listIds,[11,8]);
});
