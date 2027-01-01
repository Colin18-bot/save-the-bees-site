import test from 'node:test';
import assert from 'node:assert/strict';
import {campaignPreflight} from './campaign-preflight.mjs';

const e1='member1@example.invalid',e2='member2@example.invalid',e3='member3@example.invalid';
const env0={SUPABASE_URL:'https://uihngfpmoasnofyrvpmw.supabase.co',BREVO_FREE_LIST_ID:'3',BREVO_PREMIUM_LIST_ID:'4',BREVO_HIVETAG_SYNC_API_KEY:'mock'};
const profile=(email,extra={})=>({email,authEmail:email,authConfirmed:true,active:true,consent:true,consentEvidenceValid:true,level:'free',linkedId:'100',rememberedSuppression:false,...extra});
const contact=(email,listIds,extra={})=>({email,id:100,listIds,emailBlacklisted:false,listUnsubscribed:[],...extra});
function harness(initialContacts,initialProfiles,options={}){
 const getState=()=>({outstanding:options.outstanding??0,profiles:structuredClone(initialProfiles)});
 let reads=0,requests=0;
 const res=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{'Content-Type':'application/json'}});
 async function fetcher(url,o){
   requests++;assert.equal(o.method,'GET');assert.equal(o.headers['api-key'],'mock');
   const u=new URL(url);assert.equal(u.origin,'https://api.brevo.com');
   const m=u.pathname.match(/^\/v3\/contacts\/lists\/(\d+)\/contacts$/);
   if(m){const id=Number(m[1]);assert([3,4].includes(id));
      const cs=initialContacts.filter(c=>c.listIds.includes(id)),offset=Number(u.searchParams.get('offset')),limit=Number(u.searchParams.get('limit'));
      return res({contacts:cs.slice(offset,offset+limit),count:cs.length});
   }
   assert.equal(u.searchParams.get('identifierType'),'email_id');
   if(options.failGet)return res({},503);
   const c=initialContacts.find(c=>c.email===decodeURIComponent(u.pathname.split('/').at(-1)));
   return c?res(c):res({},404);
 }
 const run=(e={})=>campaignPreflight({env:k=>({...env0,...e})[k],fetcher,pageSize:1,readState:async()=>{
   reads++;return reads===2&&options.lastState?options.lastState:getState();
 }});
 return {run,requests:()=>requests};
}
test('only current eligible contact in the right list: ready',async()=>{
 const h=harness([contact(e2,[3,8])],[profile(e2),profile(e1,{consent:false,linkedId:null})]);const r=await h.run();
 assert.equal(r.ready,true);assert.equal(r.eligible,1);assert.equal(r.freeMembers,1);
});
test('pending or failed sync blocks readiness even if lists match',async()=>{
 const r=await harness([contact(e2,[3])],[profile(e2)],{outstanding:1}).run();assert.equal(r.ready,false);assert.equal(r.outstanding,1);
});
test('withdrawn consent, deleted or unconfirmed contact remaining on list blocks readiness',async()=>{
 for(const ps of [[profile(e2,{consent:false})],[],[profile(e2,{authConfirmed:false})]]){
  const r=await harness([contact(e2,[3])],ps).run();assert.equal(r.ready,false);assert.equal(r.stale+r.unexpected,1);
 }
});
test('eligible contact missing from Brevo or lists blocks readiness',async()=>{
 for(const cs of [[],[contact(e2,[8])]]){const r=await harness(cs,[profile(e2)]).run();assert.equal(r.ready,false);assert.equal(r.missing,1);}
});
test('wrong membership tier or both lists blocks readiness',async()=>{
 for(const cs of [[contact(e2,[4])],[contact(e2,[3,4])]]){const r=await harness(cs,[profile(e2)]).run();assert.equal(r.ready,false);assert.equal(r.wrongTier,1);}
});
test('premium membership correctly matched',async()=>{
 const r=await harness([contact(e2,[4])],[profile(e2,{level:'premium'})]).run();assert.equal(r.ready,true);
});
test('unknown contact blocks readiness',async()=>{
 const r=await harness([contact('outside@example.invalid',[3])],[]).run();assert.equal(r.ready,false);assert.equal(r.unexpected,1);
});
test('global blocklist or list unsubscribe not durably recorded blocks readiness',async()=>{
 for(const c of [contact(e2,[8],{emailBlacklisted:true}),contact(e2,[8],{listUnsubscribed:[3]})]){
  const r=await harness([c],[profile(e2)]).run();assert.equal(r.ready,false);assert.equal(r.suppressionReview,1);
 }
});
test('durably recorded suppression excluded even if remote contact missing',async()=>{
 for(const cs of [[],[contact(e2,[8])]]){const r=await harness(cs,[profile(e2,{rememberedSuppression:true})]).run();assert.equal(r.ready,true);assert.equal(r.suppressed,1);}
});
test('recorded suppression still in marketing list needs cleanup',async()=>{
 const r=await harness([contact(e2,[3])],[profile(e2,{rememberedSuppression:true})]).run();assert.equal(r.ready,false);assert.equal(r.suppressionReview,1);
});
test('missing/mismatched Brevo link blocks readiness',async()=>{
 const r=await harness([contact(e2,[3])],[profile(e2,{linkedId:null})]).run();assert.equal(r.ready,false);assert.equal(r.unlinked,1);
});
test('new withdrawal during check invalidates report',async()=>{
 const r=await harness([contact(e2,[3])],[profile(e2)],{lastState:{outstanding:1,profiles:[profile(e2,{consent:false})]}}).run();
 assert.equal(r.ready,false);assert.equal(r.databaseChanged,true);
});
test('staging project or lists rejected before requests',async()=>{
 const h=harness([],[]);await assert.rejects(h.run({SUPABASE_URL:'https://ifftieqpxlychzrqetto.supabase.co'}),/Wrong production/);
 await assert.rejects(h.run({BREVO_FREE_LIST_ID:'11',BREVO_PREMIUM_LIST_ID:'12'}),/Wrong production/);assert.equal(h.requests(),0);
});
test('provider lookup failure is not reported as ready',async()=>{
 await assert.rejects(harness([contact(e2,[3])],[profile(e2)],{failGet:true}).run(),/503/);
});

test('opt-in lacking recorded consent evidence blocks readiness',async()=>{
 const r=await harness([],[profile(e2,{consentEvidenceValid:false})]).run();assert.equal(r.ready,false);assert.equal(r.invalidConsentEvidence,1);
});
