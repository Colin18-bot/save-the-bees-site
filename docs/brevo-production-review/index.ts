// REVIEW ONLY. Deploy to the approved production project only after validation.
import {createClient} from "https://esm.sh/@supabase/supabase-js@2.45.1";
import {makeHandler} from "./worker.mjs";
const env=(name:string)=>Deno.env.get(name);
const project="https://uihngfpmoasnofyrvpmw.supabase.co";
const key=env("SUPABASE_SERVICE_ROLE_KEY");
Deno.serve(async (req)=>{
 if(env("SUPABASE_URL")!==project||!key)return new Response("Unavailable",{status:503});
 const admin=createClient(project,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const rpc=async(args)=>{
   const {data,error}=await admin.rpc("hivetag_brevo_prod_rpc",args);
   if(error)throw Error(error.code==="P0001"?"Database review required":"RPC unavailable");
   return data;
 };
 return makeHandler({env,rpc,fetcher:fetch})(req);
});
