import { afterEach, describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import { anyApi, type FunctionReference } from "convex/server";
import schema from "../convex/schema";
const app = () => convexTest(schema, {
  "../convex/_generated/server.js": async () => ({}),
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
 it("uses Gemini only for published in-school lessons and rechecks withdrawals before saving",async()=>{
 const {db,teacher,student,other}=await fixture();
 vi.stubEnv("GEMINI_API_KEY","test-key");
 const infer=vi.fn(async()=>new Response(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify({hint:"Think about equal portions. What does the whole represent?",quote:"Equivalent fractions name the same amount."})}]}}]}),{status:200}));
 vi.stubGlobal("fetch",infer);
 const input={...data,question:"Explain equivalent fractions",language:"en"};
 await expect(db.action(refs.askGemini,input)).rejects.toThrow("Authentication required");
 await teacher.mutation(refs.addPages,batch);
 const [row]=await teacher.query(refs.listReview,{});
 expect((await student.action(refs.askGemini,input)).source).toBeNull();
 expect(infer).not.toHaveBeenCalled();
 await teacher.mutation(refs.publish,{id:row.id});
 const answer=await student.action(refs.askGemini,input);
 expect(answer.text).toContain("Think about equal portions");
 expect(answer.source).toBe("Equivalent fractions · p. 7");
 expect(infer).toHaveBeenCalledTimes(1);
 expect((await other.action(refs.askGemini,input)).source).toBeNull();
 expect(infer).toHaveBeenCalledTimes(1);
 const count=(await student.query(refs.recentTurns,{})).length;
 infer.mockImplementationOnce(async()=>{
   await teacher.mutation(refs.publish,{id:row.id,nextStatus:"pending"});
   return new Response(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify({hint:"Consider the equal portions. What can you compare?",quote:"Equivalent fractions name the same amount."})}]}}]}));
 });
 await expect(student.action(refs.askGemini,input)).rejects.toThrow("This lesson changed");
 expect((await student.query(refs.recentTurns,{})).length).toBe(count);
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
