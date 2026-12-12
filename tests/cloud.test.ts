import { afterEach, describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import { anyApi, type FunctionReference } from "convex/server";
import schema from "../convex/schema";
const app = () => convexTest(schema, {
  "../convex/_generated/server.js": async () => ({}),
  "../convex/http.ts": () => import("../convex/http"),
  "../convex/school.ts": () => import("../convex/school"),
});
const refs=anyApi.school;
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
const enroll=refs.enroll as unknown as FunctionReference<"mutation","internal">;
const data={grade:"P4",course:"Mathematics"};
async function fixture(){
 const db=app();
 for (const [subject,role,schoolCode] of [["user_tea","teacher","a"],["user_stu","student","a"],["user_other","student","b"]]){
  await db.mutation(enroll,{subject,role,schoolCode,schoolName:schoolCode});
 }
 return {db,teacher:db.withIdentity({subject:"user_tea"}),student:db.withIdentity({subject:"user_stu"}),other:db.withIdentity({subject:"user_other"})};
}
const batch={...data,importKey:"a".repeat(64),title:"Equivalent fractions",language:"en",pages:[{page:7,text:"Equivalent fractions name the same amount. Cross-multiply the numerator of each fraction by the denominator of the other fraction."}]};
const question={...data,question:"Are 1/2 and 2/4 equivalent?",language:"en"};
describe("Clerk membership and hosted curriculum",()=>{
 it("answers across subjects with Gemini, scopes optional lessons and rechecks withdrawals",async()=>{
 const {db,teacher,student,other}=await fixture();
 vi.stubEnv("GEMINI_API_KEY","test-key");
 const infer=vi.fn(async(_url:string,options:RequestInit)=>{
   const call=JSON.parse(String(options.body));
   expect(call.tools).toEqual([{google_search:{}}]);
   const {pages}=JSON.parse(call.contents[0].parts[0].text);
   const hint="Think about equal portions. What does the whole represent?";
   const quote=pages.length?"Equivalent fractions name the same amount.":"";
   return Response.json({candidates:[{content:{parts:[{text:JSON.stringify({hint,quote})}]}}]});
 });
 vi.stubGlobal("fetch",infer);
 const input={...data,question:"Explain equivalent fractions",language:"en"};
 await expect(db.action(refs.askGemini,input)).rejects.toThrow("Authentication required");
 await teacher.mutation(refs.addPages,batch);
 const [row]=await teacher.query(refs.listReview,{});
 expect((await student.action(refs.askGemini,input)).source).toBeNull();
 expect(infer).toHaveBeenCalledTimes(1);
 expect(String(infer.mock.calls[0][1].body)).not.toContain(batch.pages[0].text);
 await teacher.mutation(refs.publish,{id:row.id});
 const answer=await student.action(refs.askGemini,input);
 expect(answer.text).toContain("Think about equal portions");
 expect(answer.source).toBe("Equivalent fractions · p. 7");
 expect(infer).toHaveBeenCalledTimes(2);
 expect((await other.action(refs.askGemini,input)).source).toBeNull();
 expect(infer).toHaveBeenCalledTimes(3);
 expect(String(infer.mock.calls[2][1].body)).not.toContain(batch.pages[0].text);
 const count=(await student.query(refs.recentTurns,{})).length;
 infer.mockImplementationOnce(async()=>{
   await teacher.mutation(refs.publish,{id:row.id,nextStatus:"pending"});
   return new Response(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify({hint:"Consider the equal portions. What can you compare?",quote:"Equivalent fractions name the same amount."})}]}}]}));
 });
 await expect(student.action(refs.askGemini,input)).rejects.toThrow("This lesson changed");
 expect((await student.query(refs.recentTurns,{})).length).toBe(count);
 });
 it("lets only school admins grant access within their school", async () => {
   const {db, teacher, student} = await fixture();
   await db.mutation(enroll, {subject:"user_admin", role:"admin", schoolCode:"a", schoolName:"a"});
   const admin = db.withIdentity({subject:"user_admin"});
   const member = db.withIdentity({subject:"user_new"});
   const input = {subject:"user_new", role:"student"};
   for (const actor of [db, teacher, student, member]) {
     await expect(actor.mutation(refs.setSchoolMember, input)).rejects.toThrow();
   }
   await admin.mutation(refs.setSchoolMember, input);
   await admin.mutation(refs.setSchoolMember, input);
   expect(await member.query(refs.whoAmI, {})).toEqual({role:"student", school:"a"});
   await admin.mutation(refs.setSchoolMember, {...input, role:"teacher"});
   expect(await member.query(refs.whoAmI, {})).toEqual({role:"teacher", school:"a"});
   for (const subject of ["user_other", "user_admin"]) {
     await expect(admin.mutation(refs.setSchoolMember, {...input, subject})).rejects.toThrow();
   }
   await expect(admin.mutation(refs.setSchoolMember, {...input, role:"admin"})).rejects.toThrow();
   expect(await admin.query(refs.listReview, {})).toEqual([]);
 });
 it("requires a membership and a teacher role",async()=>{
 const {db,student,teacher}=await fixture();
 expect(await db.query(refs.whoAmI,{})).toBe(null);
 expect(await teacher.query(refs.whoAmI,{})).toEqual({role:"teacher",school:"a"});
 expect(await db.withIdentity({subject:"user_new"}).query(refs.whoAmI,{})).toBe(null);
 await expect(student.mutation(refs.addPages,batch)).rejects.toThrow("Access denied");
 await expect(db.mutation(refs.ask,question)).rejects.toThrow("Authentication required");
 });
 it("cites only a published in-school page and respects withdrawal",async()=>{
 const {teacher,student,other}=await fixture();
 expect(await teacher.mutation(refs.addPages,batch)).toEqual({count:1});
 expect(await teacher.mutation(refs.addPages,batch)).toEqual({count:0});
 const [row]=await teacher.query(refs.listReview,{});
 expect((await student.mutation(refs.ask,question)).source).toBeNull();
 await teacher.mutation(refs.publish,{id:row.id});
 expect(await student.mutation(refs.ask,question)).toMatchObject({source:"Equivalent fractions · p. 7",visual:"fraction-bars"});
 expect((await other.mutation(refs.ask,question)).source).toBeNull();
 expect((await student.mutation(refs.ask,{...question,grade:"P5"})).source).toBeNull();
 expect((await student.query(refs.shelf,{...data,paginationOpts:{numItems:20,cursor:null}})).items).toHaveLength(1);
 await teacher.mutation(refs.publish,{id:row.id,nextStatus:"pending"});
 expect((await student.mutation(refs.ask,question)).source).toBeNull();
 expect((await other.query(refs.recentTurns,{}))).toHaveLength(1);
 });
});

it("publishes within a school and grades a student's first submission on the server",async()=>{
  const {teacher,student,other}=await fixture();
  const exercise={...data,title:"Fractions",question:"Which equals half?",choices:["1/2","1/3","1/4"],correct:0};
  await expect(student.mutation(refs.assignExercise,exercise)).rejects.toThrow();
  const id=await teacher.mutation(refs.assignExercise,exercise);
  const [published]=await student.query(refs.assignedExercises,data);
  expect(published).not.toHaveProperty("correct");
  expect(await other.query(refs.assignedExercises,data)).toEqual([]);
  await expect(other.mutation(refs.submitExercise,{id,choice:0})).rejects.toThrow();
  expect(await student.mutation(refs.submitExercise,{id,choice:1})).toBe(false);
  expect(await student.mutation(refs.submitExercise,{id,choice:0})).toBe(false);
  expect(await teacher.query(refs.recentMarks,{})).toHaveLength(1);
  await expect(student.query(refs.recentMarks,{})).rejects.toThrow();
});
it("checks drawing access before sending pixels upstream",async()=>{
  const {teacher,student}=await fixture();const fetchMock=vi.fn();vi.stubGlobal("fetch",fetchMock);
  await expect(teacher.action(refs.readDrawing,{image:"test"})).rejects.toThrow();
  await expect(student.action(refs.readDrawing,{image:"invalid"})).rejects.toThrow();
  expect(fetchMock).not.toHaveBeenCalled();
});

it("preserves multipart order and lesson attribution on the student OpenRouter path",async()=>{
  const {teacher,student}=await fixture();
  vi.stubEnv("TR_TUTOR_PROVIDER","openrouter-test");vi.stubEnv("OPENROUTER_API_KEY","fake-test-only");
  await teacher.mutation(refs.addPages,batch);
  const [row]=await teacher.query(refs.listReview,{});await teacher.mutation(refs.publish,{id:row.id});
  const quote="Equivalent fractions name the same amount.";
  const calls:string[]=[];
  const infer=vi.fn(async(url:string,init:RequestInit)=>{
    const request=JSON.parse(String(init.body));
    expect(request.model.endsWith(":free")).toBe(true);
    const path=new URL(url).pathname;calls.push(path);
    if(path==="/api/alpha/decisions")return Response.json({answers:{intent:{type:"choice",choice:"multipart"}}});
    if(path==="/api/v1/embeddings")return Response.json({data:request.input.map((_:string,index:number)=>({index,embedding:[.2,1]}))});
    if(path==="/api/v1/chat/completions")return Response.json({choices:[{message:{content:JSON.stringify({parts:[
      {answer:"These represent the same amount.",page:0,quote},{answer:"Compare the cross-products.",page:0,quote}
    ]})}}]});
    if(path==="/api/v1/audio/speech")return new Response(new Uint8Array([0,1,2,3]));
    throw Error("Unexpected provider");
  });
  vi.stubGlobal("fetch",infer);
  // A paraphrase without keyword matches can retrieve a page, within the learner's school.
  const args={...data,question:"Do these mean alike? How would I verify?",language:"en"};
  const reply=await student.action(refs.askGemini,args);
  expect(reply.text).toBe("1. These represent the same amount.\n\n2. Compare the cross-products.");
  expect(reply.source).toBe("Equivalent fractions · p. 7");
  expect(calls.sort()).toEqual(["/api/alpha/decisions","/api/v1/chat/completions"]);
  await expect(teacher.action(refs.testReadAloud,{text:"A test"})).rejects.toThrow();
  expect((await student.action(refs.testReadAloud,{text:"A test"})).byteLength).toBe(4);
  vi.stubEnv("TR_TUTOR_PROVIDER","gemini");await expect(student.action(refs.testReadAloud,{text:"A test"})).rejects.toThrow();
});

it("sends one authorized audio turn with only the student's published lessons",async()=>{
  const {db,teacher,student,other}=await fixture();
  await teacher.mutation(refs.addPages,batch);
  const [row]=await teacher.query(refs.listReview,{});
  await teacher.mutation(refs.publish,{id:row.id});
  vi.stubEnv("OPENROUTER_API_KEY","tester");
  const infer=vi.fn(async(_url:string,init:RequestInit)=>{
    const call=JSON.parse(String(init.body));
    expect(call).toMatchObject({model:"openai/gpt-audio-mini",stream:true,modalities:["text","audio"]});
    expect(call.messages[0].content).toContain("Teach any academic subject");
    expect(call.messages[0].content).toContain("unrelated requests");
    expect(call.tools[0].type).toBe("openrouter:web_search");
    expect(call.messages.at(-1).content[0].input_audio.format).toBe("wav");
    return new Response("data: [DONE]\n\n");
  });
  vi.stubGlobal("fetch",infer);
  const turn={method:"POST",body:JSON.stringify({...data,audio:"UklGRg==",language:"en",history:[]})};
  expect((await db.fetch("/talk",turn)).status).toBe(401);
  expect((await teacher.fetch("/talk",turn)).status).toBe(403);
  expect(infer).not.toHaveBeenCalled();
  const reply=await student.fetch("/talk",turn);
  expect(reply.status).toBe(200);
  expect(await reply.text()).toContain("[DONE]");
  expect(infer.mock.calls[0][1].body).toContain(batch.title);
  expect((await other.fetch("/talk",turn)).status).toBe(200);
  expect(infer.mock.calls[1][1].body).not.toContain(batch.title);
  expect(infer).toHaveBeenCalledTimes(2);
});

it("keeps standard students on OpenRouter and enforces premium access on the server", async () => {
  const {db, student, other} = await fixture();
  vi.stubEnv("OPENROUTER_API_KEY", "router-fixture");
  vi.stubEnv("OPENAI_REALTIME_API_KEY", "premium-fixture");
  const call = vi.fn(async (url: string, init: RequestInit) => {
    if (url === "https://api.openai.com/v1/realtime/calls") return new Response("v=0 answer");
    expect(url).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect(JSON.parse(String(init.body))).toMatchObject({
      model: "openai/gpt-audio-mini", audio: {voice: "coral"}, stream: true
    });
    return new Response("data: [DONE]\n\n");
  });
  vi.stubGlobal("fetch", call);
  const post = (body: object) => ({method:"POST", body:JSON.stringify({...data,language:"en",history:[],...body})});
  const offer = post({sdp:"v=0 offer",premium:true});
  expect((await student.query(refs.whoAmI, {}))?.realtime).toBeUndefined();
  expect((await student.fetch("/talk", offer)).status).toBe(403);
  expect(call).not.toHaveBeenCalled();
  for (const body of [{greeting:true, firstName:"Alex"}, {audio:"UklGRg=="}]) {
    expect((await student.fetch("/talk",post(body))).status).toBe(200);
  }
  expect(call).toHaveBeenCalledTimes(2);
  await db.run(async ctx=>{
    const member=await ctx.db.query("memberships").withIndex("by_subject",q=>q.eq("subject","user_stu")).unique();
    await ctx.db.patch(member!._id,{premium:true});
  });
  expect((await student.query(refs.whoAmI,{}))?.realtime).toBe(true);
  expect((await other.fetch("/talk",offer)).status).toBe(403);
  expect((await student.fetch("/talk",offer)).status).toBe(200);
  expect(call.mock.calls.at(-1)?.[0]).toBe("https://api.openai.com/v1/realtime/calls");
  vi.stubEnv("OPENAI_REALTIME_API_KEY","");
  expect((await student.fetch("/talk",offer)).status).toBe(403);
});
