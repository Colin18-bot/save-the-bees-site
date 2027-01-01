import test from 'node:test';
import assert from 'node:assert/strict';
import {makeHandler,paceBrevoReads} from './worker.mjs';

const base={SUPABASE_URL:'https://uihngfpmoasnofyrvpmw.supabase.co',BREVO_FREE_LIST_ID:'3',BREVO_PREMIUM_LIST_ID:'4',BREVO_HIVETAG_SYNC_API_KEY:'FAKE',BREVO_HIVETAG_SYNC_WRITE_ENABLED:'true'};
const userId='00000000-0000-4000-8000-000000000001',jobId='00000000-0000-4000-8000-000000000002', token='a'.repeat(64);
const email='member@example.invalid';
const person=(extra={})=>({userId,email,authEmail:email,active:true,authConfirmed:true,authConfirmedAt:'2027-01-01T00:00:00Z',consent:true,
 consentUpdatedAt:'2027-01-01T00:00:00Z',consentVersion:'v1',consentSource:'registration',consentEvidenceValid:true,level:'free',linkedId:null,rememberedSuppression:false,managed:false,...extra});
const contact=(extra={})=>({id:99,email,listIds:[3],emailBlacklisted:false,listUnsubscribed:[],...extra});
const callBody=(b={jobId,token})=>new Request('https://example.invalid/worker',{method:'POST',body:JSON.stringify(b)});
function fixture({kind='reconcile',member=person(),stateEligible=true,contacts=[],envExtra={},rpcExtra={},badClaim=false,failPost=false,failRead=false,managed=false}={}){
 const requests=[],actions=[],sequence=[],outcomes=[];let cs=structuredClone(contacts),claimed=false;
 const env=k=>({...base,...envExtra})[k];
 const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{'Content-Type':'application/json'}});
 const rpc=async a=>{
  assert.equal(a.p_job,jobId);assert.equal(a.p_token,token);
  actions.push(a);sequence.push(a.p_action);
  if(a.p_action in rpcExtra)return rpcExtra[a.p_action](a);
  switch(a.p_action){
   case 'claim':if(badClaim||claimed)return null;claimed=true;return {kind,userId,mode:'live'};
   case 'write_enabled':return true;
   case 'read_user':return {member,fingerprint:'fixture-fingerprint',eligible:stateEligible};
   case 'snapshot':return {profiles:[member],count:1,outstanding:0,unresolvedOwnership:0};
   case 'suppression_has':return false;
   case 'suppression_record':return true;
   case 'prepare':return true;
   case 'finalize':return true;
   case 'is_owned':return managed;
   case 'lookup':return member;
   case 'finish':outcomes.push(a.p_args);return true;
   default:throw Error('unexpected RPC');
  }
 };
 const fetcher=async(url,options)=>{
  const u=new URL(url);assert.equal(u.origin,'https://api.brevo.com');assert.equal(options.headers['api-key'],'FAKE');
  const b=options.body?JSON.parse(options.body):null,m=options.method;
  requests.push({url,method:m,body:b});sequence.push(m);
  const list=u.pathname.match(/\/contacts\/lists\/(\d+)\/contacts$/);
  if(list){assert.equal(m,'GET');const listId=Number(list[1]);assert([3,4].includes(listId));const delivered=cs.filter(c=>c.listIds.includes(listId));return json({count:delivered.length,contacts:delivered});}
  if(m==='GET'){if(failRead)return json({},429);const lookup=decodeURIComponent(u.pathname.split('/').at(-1));const c=cs.find(c=>c.email===lookup||String(c.id)===lookup);return c?json(c):json({},404);}
  if(m==='POST'){if(failPost)return json({},503);assert.deepEqual(b,{email,listIds:[3],updateEnabled:false});cs.push(contact());return json({id:99},201);}
  if(m==='PUT'){assert(Object.keys(b).every(k=>['listIds','unlinkListIds'].includes(k)));assert([...b.listIds??[],...b.unlinkListIds??[]].every(id=>[3,4].includes(id)));const id=Number(u.pathname.split('/').at(-1));const c=cs.find(c=>c.id===id);assert(c);c.listIds=[...new Set([...c.listIds,...b.listIds??[]])].filter(i=>!(b.unlinkListIds??[]).includes(i));return new Response(null,{status:204});}
  throw Error('network not permitted');
 };
 return {handler:makeHandler({env,rpc,fetcher,readIntervalMs:0}),actions,requests,outcomes,sequence};
}
test('rejects wrong project before claiming job',async()=>{const f=fixture({envExtra:{SUPABASE_URL:'https://ifftieqpxlychzrqetto.supabase.co'}});assert.equal((await f.handler(callBody())).status,403);assert.equal(f.actions.length,0);});
test('rejects caller-provided account/list inputs and invalid token',async()=>{const f=fixture();for(const b of [{jobId,token,userId},{jobId,token:'bad'}])assert.equal((await f.handler(callBody(b))).status,401);assert.equal(f.actions.length,0);});
test('invalid lease never reads provider',async()=>{const f=fixture({badClaim:true});assert.equal((await f.handler(callBody())).status,401);assert.equal(f.requests.length,0);});
test('write flag false refuses production reconcile',async()=>{const f=fixture({envExtra:{BREVO_HIVETAG_SYNC_WRITE_ENABLED:'false'}});assert.equal((await f.handler(callBody())).status,502);assert.equal(f.requests.length,0);});
test('audit read-only despite runtime write flag enabled',async()=>{const f=fixture({kind:'inventory'});assert.equal((await f.handler(callBody())).status,200);assert(f.requests.length>0);assert(f.requests.every(r=>r.method==='GET'));assert(!f.actions.some(a=>['prepare','finalize','suppression_record'].includes(a.p_action)));assert.equal(f.outcomes[0].outcome.wouldCreate,1);});
test('approved reconcile records intent before mutation and verifies link afterwards',async()=>{const f=fixture();assert.equal((await f.handler(callBody())).status,200);assert(f.sequence.indexOf('prepare')<f.sequence.indexOf('POST'));assert(f.sequence.indexOf('finalize')>f.sequence.indexOf('POST'));assert.equal(f.outcomes[0].status,'succeeded');});
test('consent/tier race: refused preparation blocks provider write',async()=>{const f=fixture({rpcExtra:{prepare:()=>false}});assert.equal((await f.handler(callBody())).status,502);assert(f.requests.every(r=>r.method==='GET'));assert.equal(f.outcomes[0].status,'retry');});
test('transient provider failure queues retry, no contact link finalized',async()=>{const f=fixture({failPost:true});assert.equal((await f.handler(callBody())).status,502);assert.equal(f.outcomes[0].status,'retry');assert(!f.actions.some(a=>a.p_action==='finalize'));});
test('unconfirmed or withdrawn never-managed member does not reach provider',async()=>{const f=fixture({member:person({consent:false}),stateEligible:false});assert.equal((await f.handler(callBody())).status,200);assert.equal(f.requests.length,0);assert.equal(f.outcomes[0].outcome.code,'not_eligible');});
test('cleanup cannot remove unexpected unowned contact',async()=>{const f=fixture({kind:'cleanup',contacts:[contact()]});assert.equal((await f.handler(callBody())).status,502);assert(f.requests.every(r=>r.method==='GET'));assert.equal(f.outcomes[0].status,'failed');});
test('preflight blocks unresolved ownership and makes no writes',async()=>{const p=person({linkedId:'99'});const f=fixture({kind:'preflight',member:p,contacts:[contact()],rpcExtra:{snapshot:()=>({profiles:[p],count:1,outstanding:0,unresolvedOwnership:1})}});assert.equal((await f.handler(callBody())).status,200);assert.equal(f.outcomes[0].outcome.ready,false);assert(f.requests.every(r=>r.method==='GET'));});

test('rate-limited inventory stops after first failed read and queues retry',async()=>{
 const f=fixture({kind:'inventory',failRead:true});assert.equal((await f.handler(callBody())).status,502);
 assert.equal(f.requests.length,1);assert.equal(f.outcomes[0].status,'retry');assert.equal(f.outcomes[0].outcome.code,'brevo_http_429');
 assert(!f.actions.some(a=>['prepare','finalize','suppression_record'].includes(a.p_action)));
});
test('read pacing spaces consecutive calls while leaving write authorization flow intact',async()=>{
 let t=1000;const starts=[],sleeps=[];const f=paceBrevoReads(async(_u,o)=>{starts.push([o.method,t]);return new Response(null,{status:204});},
 {minIntervalMs:450,now:()=>t,sleep:async ms=>{sleeps.push(ms);t+=ms;}});
 await f('https://example.invalid',{method:'GET'});await f('https://example.invalid',{method:'GET'});
 await f('https://example.invalid',{method:'PUT'});await f('https://example.invalid',{method:'GET'});
 assert.deepEqual(starts,[['GET',1000],['GET',1450],['PUT',1450],['GET',1900]]);assert.deepEqual(sleeps,[450,450]);
});
