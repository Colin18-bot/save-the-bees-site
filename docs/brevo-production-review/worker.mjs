// REVIEW ONLY — testable service-only worker. A short-lived leased job is the
// only input accepted; no public userId, email, list, project or API key input.
import {syncProductionBrevoConsent} from "./production-policy.mjs";
import {sweepProductionMemberships} from "./lifecycle-cleanup.mjs";
import {campaignPreflight} from "./campaign-preflight.mjs";

const PROJECT="https://uihngfpmoasnofyrvpmw.supabase.co";
const normalized=e=>typeof e==="string"?e.trim().toLowerCase():"";
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,"0")).join("");
const emailHash=async email=>{const e=normalized(email);if(!e)throw Error("Missing address");return hash(e)};
const response=(status,body)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
const eligible=p=>p&&p.active===true&&p.authConfirmed===true&&normalized(p.email)&&normalized(p.email)===normalized(p.authEmail)&&p.consent===true&&p.consentEvidenceValid===true&&["free","premium"].includes(p.level);
const toPolicy=p=>({
 user:{email:p.authEmail,email_confirmed_at:p.authConfirmedAt},
 profile:{email:p.email,subscription_level:p.level,marketing_email_consent:p.consent,
   marketing_email_consent_updated_at:p.consentUpdatedAt,marketing_email_consent_source:p.consentSource,
   marketing_email_consent_version:p.consentVersion,brevo_contact_id:p.linkedId}
});
const safeInteger=n=>Number.isSafeInteger(n)&&n>=0;
function errorOutcome(error){
 const s=String(error?.message??"");
 const http=s.match(/Brevo (?:GET|POST|PUT)(?: request)? failed [(]?HTTP (\d{3})/i)?.[1];
 if(http)return {code:"brevo_http_"+http,retry:[408,425,429].includes(Number(http))||Number(http)>=500};
 // Never store or return API bodies, emails, keys, request URLs or raw errors.
 return {code:"review_or_retry_required",retry:/state changed|HTTP request could not be completed|RPC unavailable|timeout/i.test(s)};
}

// Keep contact reads comfortably below the provider's general rate limit.
// Per-job pacing, and no automatic retries within a job on 429/5xx. The
// database dispatcher owns retry/backoff. Do not cache contact responses.
export function paceBrevoReads(fetcher,{minIntervalMs=450,now=()=>Date.now(),sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))}={}){
 let nextReadAt=0;
 return async (url,options)=>{
  if((options?.method??"GET")==="GET"){
   const wait=nextReadAt-now();if(wait>0)await sleep(wait);
   if(options?.signal?.aborted)throw Error("Brevo HTTP request could not be completed");
   nextReadAt=now()+minIntervalMs;
  }
  return fetcher(url,options);
 };
}
export function makeHandler({env,rpc,fetcher:transport,readIntervalMs=450}){
 return async req=>{
  if(env("SUPABASE_URL")!==PROJECT)return response(403,{error:"wrong_environment"});
  if(req.method!=="POST")return response(405,{error:"method_not_allowed"});
  let body;
  try{
   if(Number(req.headers.get("content-length")??"0")>512)return response(413,{error:"request_too_large"});
   const raw=await req.text();if(raw.length>512)return response(413,{error:"request_too_large"});
   body=JSON.parse(raw);
  }catch{return response(400,{error:"invalid_request"});}
  if(!body||Object.keys(body).length!==2||!(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(body.jobId??""))||!(/^[0-9a-f]{64}$/.test(body.token??"")))
   return response(401,{error:"invalid_job_credentials"});
  const call=(action,args={})=>rpc({p_action:action,p_job:body.jobId,p_token:body.token,p_args:args});
  let job;
  try{job=await call("claim");}catch{return response(503,{error:"job_unavailable"});}
  if(!job)return response(401,{error:"invalid_or_expired_job"});
  const fetcher=paceBrevoReads(transport,{minIntervalMs:readIntervalMs});
  const finish=async(status,outcome)=>{
   if(await call("finish",{status,outcome})!==true)throw Error("RPC unavailable");
  };
  const store={
   has:async email=>{const result=await call("suppression_has",{hash:await emailHash(email)});if(typeof result!=="boolean")throw Error("Unverified suppression");return result;},
   record:async(email,reason)=>{if(await call("suppression_record",{hash:await emailHash(email),reason})!==true)throw Error("Suppression evidence unavailable");}
  };
  const checkSnapshot=async()=>{
   const state=await call("snapshot");
   if(!state||!Array.isArray(state.profiles)||!safeInteger(state.count)||state.count!==state.profiles.length
       ||!safeInteger(state.outstanding)||!safeInteger(state.unresolvedOwnership))throw Error("Incomplete snapshot");
   return {profiles:state.profiles,outstanding:state.outstanding+state.unresolvedOwnership};
  };
  const writeEnabled=async()=>env("BREVO_HIVETAG_SYNC_WRITE_ENABLED")==="true"&&(await call("write_enabled"))===true;
  const cleanup=async()=>{
   if(!await writeEnabled())throw Error("Production writes disabled");
   const report=await sweepProductionMemberships({env,fetcher,mode:"repair",suppressionStore:store,
     isPreviouslyManaged:async(email,id)=>(await call("is_owned",{hash:await emailHash(email),contactId:String(id)}))===true,
     assertWriteEnabled:writeEnabled,
     lookup:async email=>{
      const p=await call("lookup",{email});
      if(p===null)return {kind:"missing"};
      if(!p||typeof p.active!=="boolean"||typeof p.authConfirmed!=="boolean")throw Error("Unverified lookup");
      return {kind:"found",profileEmail:p.email,authEmail:p.authEmail,active:p.active,authConfirmed:p.authConfirmed,consent:p.consent,consentEvidenceValid:p.consentEvidenceValid,level:p.level};
     }
   });
   // Unknown or unresolved identity must be reviewed, not marked successful.
   if(report.unexpected||report.suppressionReview||report.changedDuringCheck)throw Error("Cleanup review required");
   return report;
  };
  try{
   if(job.kind==="inventory"){
    // Read-only dry run: check both lists plus all confirmed opted-in identities.
    // No suppression recording, link saves, creates or membership changes.
    const state=await checkSnapshot();
    const counts=()=>({eligible:0,wouldCreate:0,wouldUpdate:0,alreadyCorrect:0,suppressed:0,review:0});
    const report={...counts(),byTier:{free:counts(),premium:counts()}};
    for(const p of state.profiles){
     if(p.consent===true&&!p.consentEvidenceValid){report.review++;continue;}
     if(!eligible(p))continue;
     report.eligible++;
     const tier=report.byTier[p.level];tier.eligible++;
     try{
      const {user,profile}=toPolicy(p);
      const r=await syncProductionBrevoConsent(user,profile,env,fetcher,store,{mode:"audit"});
      const prop={would_create:"wouldCreate",would_update:"wouldUpdate",already_correct:"alreadyCorrect",suppressed:"suppressed"}[r.status];
      if(!prop){report.review++;tier.review++;}else{report[prop]++;tier[prop]++;}
     }catch(error){
      const e=errorOutcome(error);
      if(e.retry||/^brevo_http_(401|403)$/.test(e.code))throw error;
      report.review++;tier.review++;
     }
    }
    const preflight=await campaignPreflight({env,fetcher,readState:checkSnapshot});
    await finish("succeeded",{kind:"inventory",...report,freeMembers:preflight.freeMembers,premiumMembers:preflight.premiumMembers,
      unexpected:preflight.unexpected,stale:preflight.stale,wrongTier:preflight.wrongTier,databaseChanged:preflight.databaseChanged||JSON.stringify(state)!==JSON.stringify(await checkSnapshot()),outstanding:preflight.outstanding,suppressionReview:preflight.suppressionReview});
    return response(200,{status:"audited"});
   }
   if(job.kind==="preflight"){
    const report=await campaignPreflight({env,fetcher,readState:checkSnapshot});
    await finish("succeeded",{kind:"preflight",...report});
    return response(200,{status:report.ready?"ready":"not_ready"});
   }
   if(job.kind==="cleanup"){
    const report=await cleanup();
    await finish("succeeded",{kind:"cleanup",...report});
    return response(200,{status:"succeeded"});
   }
   if(job.kind!=="reconcile"||!job.userId)throw Error("Unexpected job");
   if(!await writeEnabled())throw Error("Production writes disabled");
   const state=await call("read_user");
   if(!state||typeof state.eligible!=="boolean")throw Error("Unverified member state");
   const p=state.member;
   if(!state.eligible){
    // Only previously managed accounts need cleanup; unverified/unset/new
    // declined accounts cause no contact lookup or write.
    if(p===null||p.managed===true||p.linkedId!=null){
     const report=await cleanup();
     await finish("succeeded",{kind:"cleanup",...report});
    }else{
     await finish("succeeded",{kind:"reconcile",code:"not_eligible"});
    }
    return response(200,{status:"succeeded"});
   }
   if(!eligible(p)||typeof state.fingerprint!=="string")throw Error("Inconsistent eligibility");
   const {user,profile}=toPolicy(p);
   const h=await emailHash(p.email);
   const r=await syncProductionBrevoConsent(user,profile,env,fetcher,store,{
    mode:"write",
    assertCurrent:async(_u,_p,operation)=>{
     if(!await writeEnabled())return false;
     return await call("prepare",{hash:h,contactId:operation.contactId,fingerprint:state.fingerprint,linkedId:p.linkedId})===true;
    }
   });
   if(r.contactId!=null){
    if(await call("finalize",{hash:h,contactId:r.contactId,fingerprint:state.fingerprint})!==true)throw Error("Current account state changed or writes disabled");
   }
   await finish("succeeded",{kind:"reconcile",code:r.status});
   return response(200,{status:"succeeded"});
  }catch(error){
   const e=errorOutcome(error);
   try{await finish(e.retry?"retry":"failed",{code:e.code});}catch{/* expired lease: dispatcher will recover */}
   return response(502,{error:e.code});
  }
 };
}
