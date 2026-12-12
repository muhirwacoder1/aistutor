import {httpRouter} from "convex/server";
import {httpAction} from "./_generated/server";
import {internal} from "./_generated/api";
import {voiceInput,voiceTurn,offerInput,openCall} from "../services/models/voiceTurn";

const router = httpRouter();
const headers = {"Access-Control-Allow-Origin":"*","Cache-Control":"no-store, no-transform"};
router.route({path:"/talk",method:"OPTIONS",handler:httpAction(async()=>new Response(null,{
  status:204,headers:{...headers,"Access-Control-Max-Age":"600","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"Authorization, Content-Type"},
}))});
router.route({path:"/talk",method:"POST",handler:httpAction(async(ctx,request)=>{
  const fail=(message:string,status:number)=>Response.json({error:message},{status,headers});
  if (!await ctx.auth.getUserIdentity()) return fail("Sign in to use Talk.",401);
  if (Number(request.headers.get("Content-Length"))>2_050_000) return fail("Recording too long.",413);
  const raw=await request.text();
  if(raw.length>2_050_000)return fail("Recording too long.",413);
  let body;try{body=JSON.parse(raw);}catch{return fail("Invalid recording.",400);}
  const result=offerInput.or(voiceInput).safeParse(body);
  if(!result.success)return fail("Invalid voice turn.",400);
  const {grade,course}=result.data;
  // This query checks student membership and selects published pages for that school.
  let pages;try{pages=await ctx.runQuery(internal.school.testLessonPool,{grade,course,premiumVoice:"sdp" in result.data});}
  catch{return fail("Student workspace unavailable.",403);}
  try{
    if("sdp" in result.data){
      const answer=await openCall(result.data,pages,request.signal);
      return new Response(answer,{headers:{...headers,"Content-Type":"application/sdp"}});
    }
    const stream=await voiceTurn(result.data,pages,request.signal);
    return new Response(stream,{headers:{...headers,"Content-Type":"text/event-stream"}});
  }catch(error){return fail(error instanceof Error?error.message:"Voice service unavailable.",502);}
})});
export default router;
