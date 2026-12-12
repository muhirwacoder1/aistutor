import {
  internalMutationGeneric, mutationGeneric, queryGeneric, paginationOptsValidator,
  type DataModelFromSchemaDefinition, type GenericQueryCtx, type MutationBuilder, type QueryBuilder,
} from "convex/server";
import { ConvexError, v } from "convex/values";
import schema, { role as roleValidator, status } from "./schema.ts";
import { curriculumAnswer } from "../services/models/curriculum.ts";
import { curriculumTerms, questionTerms } from "../packages/protocol/terms.ts";
import { action, internalAction, internalQuery } from "./_generated/server.js";
import { api, internal } from "./_generated/api.js";
import { drawingInstructions } from "../services/models/study.ts";
import { testingOpenRouter,testAnswer,testDrawing,testSpeech } from "../services/models/openrouter.ts";
import { geminiAnswer } from "../services/models/gemini.ts";
import type { TurnOutput } from "../packages/protocol/index.ts";

type Data = DataModelFromSchemaDefinition<typeof schema>;
const query = queryGeneric as QueryBuilder<Data, "public">;
const mutation = mutationGeneric as MutationBuilder<Data, "public">;
const internalMutation = internalMutationGeneric as MutationBuilder<Data, "internal">;
const contentLanguage = v.union(v.literal("en"), v.literal("rw"));
const reviewValidator = v.object({
  id: v.id("curriculum"), title: v.string(), page: v.number(), excerpt: v.string(), status,
});
const webSources=v.optional(v.array(v.object({url:v.string(),title:v.string()})));
const turnValidator = v.object({
  _id: v.id("turns"), _creationTime: v.number(), schoolId: v.id("schools"),
  student: v.string(), question: v.string(), reply: v.string(),
});

function toReview(row: Data["curriculum"]["document"]) {
  const { _id, title, page, excerpt, status } = row;
  return { id: _id, title, page, excerpt, status };
}

async function member(ctx: Pick<GenericQueryCtx<Data>, "auth" | "db">, role: "student" | "teacher" | "admin") {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new ConvexError("Authentication required.");
  const record = await ctx.db.query("memberships")
    .withIndex("by_subject", q => q.eq("subject", identity.subject)).unique();
  if (!record || (record.role !== role && !(role === "teacher" && record.role === "admin"))) {
    throw new ConvexError("Access denied.");
  }
  return record;
}

export const listReview = query({
  args: {},
  returns: v.array(reviewValidator),
  handler: async (ctx) => {
    const teacher = await member(ctx, "teacher");
    const rows = await ctx.db.query("curriculum")
      .withIndex("by_school", q => q.eq("schoolId", teacher.schoolId)).take(50);
    return rows.map(toReview);
  },
});

export const reviewPage = query({
  args: { paginationOpts: paginationOptsValidator },
  returns: v.object({ items: v.array(reviewValidator), cursor: v.union(v.string(), v.null()) }),
  handler: async (ctx, { paginationOpts }) => {
    const teacher = await member(ctx, "teacher");
    const rows = await ctx.db.query("curriculum")
      .withIndex("by_school", q => q.eq("schoolId", teacher.schoolId))
      .order("desc").paginate({ ...paginationOpts, numItems: Math.min(20, paginationOpts.numItems) });
    return { items: rows.page.map(toReview), cursor: rows.isDone ? null : rows.continueCursor };
  },
});

export const addPages = mutation({
  args: {
    importKey: v.string(), title: v.string(), language: contentLanguage, grade: v.string(), course: v.string(),
    pages: v.array(v.object({ page: v.number(), text: v.string() })),
  },
  returns: v.object({ count: v.number() }),
  handler: async (ctx, input) => {
    const teacher = await member(ctx, "teacher");
    const { importKey, title, language, grade, course, pages } = input;
    if (!/^[a-f0-9]{64}$/.test(importKey) || title.trim().length < 2 || title.length > 110 ||
        !grade.trim() || grade.length > 20 || !course.trim() || course.length > 50 ||
        pages.length === 0 || pages.length > 80) throw new ConvexError("Import validation failed.");
    const seen = new Set<number>();
    let added = 0;
    for (const page of pages) {
      if (!Number.isInteger(page.page) || page.page < 1 || page.page > 9999 ||
          page.text.trim().length < 20 || page.text.length > 8000 || seen.has(page.page)) {
        throw new ConvexError("Import page validation failed.");
      }
      seen.add(page.page);
      const fixtureId = `import-${importKey}-${page.page}`;
      const existing = await ctx.db.query("curriculum").withIndex("by_school_and_fixture", q =>
        q.eq("schoolId", teacher.schoolId).eq("fixtureId", fixtureId)).unique();
      if (existing) continue;
      await ctx.db.insert("curriculum", {
        schoolId: teacher.schoolId, fixtureId, title, page: page.page, excerpt: page.text, language,
        grade, course, status: "pending", searchText: curriculumTerms(title + " " + page.text).join(" "),
      });
      added += 1;
    }
    return { count: added };
  },
});

export const publish = mutation({
  args: { id: v.id("curriculum"), nextStatus: v.optional(status) },
  returns: reviewValidator,
  handler: async (ctx, { id, nextStatus = "published" }) => {
    const teacher = await member(ctx, "teacher");
    const row = await ctx.db.get(id);
    if (!row || row.schoolId !== teacher.schoolId) throw new ConvexError("Content unavailable.");
    if (row.status !== nextStatus) await ctx.db.patch(id, { status: nextStatus });
    return toReview({ ...row, status: nextStatus });
  },
});

export const searchPublished = query({
  args: { terms: v.string(), grade: v.string(), course: v.string() },
  returns: v.array(v.object({
    id: v.id("curriculum"), title: v.string(), page: v.number(), excerpt: v.string(), language: contentLanguage,
  })),
  handler: async (ctx, { terms, grade, course }) => {
    const student = await member(ctx, "student");
    if (!terms.trim() || terms.length > 240 || grade.length > 20 || course.length > 50) return [];
    const rows = await ctx.db.query("curriculum").withSearchIndex("by_search_text", q =>
      q.search("searchText", terms).eq("schoolId", student.schoolId).eq("status", "published")
        .eq("grade", grade).eq("course", course)).take(6);
    return rows.map(({ _id, title, page, excerpt, language }) => ({
      id: _id, title, page, excerpt, language: language ?? "en",
    }));
  },
});

export const recentTurns = query({
  args: {},
  returns: v.array(turnValidator),
  handler: async (ctx) => {
    const student = await member(ctx, "student");
    return ctx.db.query("turns").withIndex("by_school_student", q =>
      q.eq("schoolId", student.schoolId).eq("student", student.subject)).order("desc").take(6);
  },
});

function hasPremiumVoice(membership: {role: string; premium?: boolean}) {
  return membership.role === "student" && membership.premium === true && Boolean(process.env.OPENAI_REALTIME_API_KEY);
}

export const whoAmI = query({
  args: {},
  returns: v.union(v.null(), v.object({ role: roleValidator, school: v.string(), realtime:v.optional(v.boolean()), openRouterTest:v.optional(v.boolean()) })),
  handler: async (ctx) => {
    const user = await ctx.auth.getUserIdentity();
    if (!user) return null;
    const membership = await ctx.db.query("memberships").withIndex("by_subject", q => q.eq("subject", user.subject)).unique();
    if (!membership) return null;
    const school = await ctx.db.get(membership.schoolId);
    return school ? { role: membership.role, school: school.name, ...(hasPremiumVoice(membership)?{realtime:true}:{}), ...(testingOpenRouter()?{openRouterTest:true}:{}) } : null;
  },
});

export const setSchoolMember = mutation({
  args: { subject: v.string(), role: v.union(v.literal("student"), v.literal("teacher")) },
  returns: v.null(),
  handler: async (ctx, { subject, role }) => {
    const admin = await member(ctx, "admin");
    if (!/^user_[a-zA-Z0-9]{1,100}$/.test(subject)) throw new ConvexError("Enter a valid account ID.");
    const existing = await ctx.db.query("memberships")
      .withIndex("by_subject", q => q.eq("subject", subject)).unique();
    if (!existing) {
      await ctx.db.insert("memberships", { subject, role, schoolId: admin.schoolId });
    } else {
      if (existing.schoolId !== admin.schoolId || existing.role === "admin") {
        throw new ConvexError("You cannot change access for this account.");
      }
      if (existing.role !== role) await ctx.db.patch(existing._id, { role });
    }
    return null;
  },
});

// Invoked only from a trusted Convex deployment's dashboard or CLI.
export const enroll = internalMutation({
  args: { subject: v.string(), role: roleValidator, schoolCode: v.string(), schoolName: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    if (!/^user_[a-zA-Z0-9]+$/.test(args.subject) || !args.schoolCode.trim() || !args.schoolName.trim()) {
      throw new ConvexError("Use a valid Clerk user ID and school.");
    }
    const existingSchool = await ctx.db.query("schools").withIndex("by_code", q => q.eq("code", args.schoolCode)).unique();
    const schoolId = existingSchool?._id ?? await ctx.db.insert("schools", { code: args.schoolCode, name: args.schoolName });
    const existing = await ctx.db.query("memberships").withIndex("by_subject", q => q.eq("subject", args.subject)).unique();
    if (existing && (existing.role !== args.role || existing.schoolId !== schoolId)) throw new ConvexError("Membership already assigned.");
    if (!existing) await ctx.db.insert("memberships", { schoolId, subject: args.subject, role: args.role });
    return null;
  },
});

export const shelf = query({
  args: { paginationOpts: paginationOptsValidator, grade: v.string(), course: v.string() },
  handler: async (ctx, { paginationOpts, grade, course }) => {
    const student = await member(ctx, "student");
    const result = await ctx.db.query("curriculum").withIndex("by_scope", q =>
      q.eq("schoolId", student.schoolId).eq("status", "published").eq("grade", grade).eq("course", course)
    ).order("desc").paginate({ ...paginationOpts, numItems: Math.min(20, paginationOpts.numItems) });
    return { items: result.page.map(toReview), cursor: result.isDone ? null : result.continueCursor };
  },
});
export const ask = mutation({
  args: { question: v.string(), language: v.union(v.literal("en"), v.literal("rw"), v.literal("both")), grade: v.string(), course: v.string() },
  handler: async (ctx, { question, language, grade, course }) => {
    const student = await member(ctx, "student");
    if (!question.trim() || question.length > 500 || grade.length > 20 || course.length > 50) throw new ConvexError("Invalid question.");
    const terms = questionTerms(question).join(" ").slice(0, 240);
    const pages = terms ? await ctx.db.query("curriculum").withSearchIndex("by_search_text", q =>
      q.search("searchText", terms).eq("schoolId", student.schoolId).eq("status", "published").eq("grade", grade).eq("course", course)
    ).take(6) : [];
    const answer = await curriculumAnswer({ text: question, language }, pages.map(p => ({
      id: p._id, title: p.title, page: p.page, excerpt: p.excerpt, language: p.language ?? "en",
    })));
    await ctx.db.insert("turns", { schoolId: student.schoolId, student: student.subject, question, reply: answer.text });
    return answer;
  },
});

export const saveAnswer = internalMutation({
  args: { question: v.string(), reply: v.string(), grade: v.string(), course: v.string(), evidence: v.array(v.id("curriculum")) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const student = await member(ctx, "student");
    for (const id of args.evidence) {
      const row = await ctx.db.get(id);
      if (!row || row.schoolId !== student.schoolId || row.status !== "published" || row.grade !== args.grade || row.course !== args.course) {
        throw new ConvexError("This lesson changed. Please ask your question again.");
      }
    }
    await ctx.db.insert("turns", { schoolId: student.schoolId, student: student.subject, question: args.question, reply: args.reply });
    return null;
  },
});

// Include a bounded semantic candidate pool even when a paraphrase has no keyword hits.
export const testLessonPool = internalQuery({
  args:{grade:v.string(),course:v.string(),premiumVoice:v.optional(v.boolean())},returns:v.array(reviewValidator),
  handler:async(ctx,{grade,course,premiumVoice})=>{
    const student=await member(ctx,"student");
    if (premiumVoice && !hasPremiumVoice(student)) throw new ConvexError("Premium voice unavailable.");
    const rows=await ctx.db.query("curriculum").withIndex("by_scope",q=>q.eq("schoolId",student.schoolId)
      .eq("status","published").eq("grade",grade).eq("course",course)).order("desc").take(12);
    return rows.map(toReview);
  },
});
export const testReadAloud = action({
  args:{text:v.string()},returns:v.bytes(),
  handler:async(ctx,{text}):Promise<ArrayBuffer>=>{
    if(!testingOpenRouter()||!text.trim()||text.length>3000)throw new ConvexError("Test speech unavailable.");
    const user=await ctx.runQuery(api.school.whoAmI,{});
    if(user?.role!=="student")throw new ConvexError("Student access required.");
    return testSpeech(text);
  },
});
export const askGemini = action({
  args: { question: v.string(), language: v.union(v.literal("en"), v.literal("rw"), v.literal("both")), grade: v.string(), course: v.string() },
  returns: v.object({ text: v.string(), webSources, source: v.union(v.string(), v.null()), visual: v.union(v.literal("fraction-bars"), v.null()) }),
  handler: async (ctx, { question, language, grade, course }): Promise<TurnOutput> => {
    if (!question.trim() || question.length > 500 || grade.length > 20 || course.length > 50) throw new ConvexError("Invalid question.");
    // The query checks school membership before any lesson reaches Gemini.
    const pages = await ctx.runQuery(api.school.searchPublished, { terms: questionTerms(question).join(" ").slice(0, 240), grade, course });
    if(testingOpenRouter()){
      const pool=await ctx.runQuery(internal.school.testLessonPool,{grade,course});
      const candidates=[...new Map([...pages,...pool].map(page=>[page.id,page])).values()];
      const {answer,evidence}=await testAnswer({text:question,language},candidates);
      await ctx.runMutation(internal.school.saveAnswer,{question,reply:answer.text,grade,course,evidence:candidates.filter(p=>evidence.includes(p.id)).map(p=>p.id)});
      return answer;
    }
    let answer:TurnOutput;
    try{
      answer=await geminiAnswer({text:question,language},pages);
    }catch(error){
      answer=await curriculumAnswer({text:question,language},pages);
      if(!answer.source)throw error;
    }
    await ctx.runMutation(internal.school.saveAnswer, { question, reply: answer.text, grade, course, evidence: pages.map(page => page.id) });
    return answer;
  },
});

// Operator-only check of the cloud key and model, without student data.
export const checkGemini = internalAction({
  args: {},
  returns: v.object({ ok: v.boolean(), model: v.string() }),
  handler: async () => {
    await geminiAnswer({ text: "What is a fraction?", language: "en" }, [{
      title: "Connection test", page: 1,
      excerpt: "A fraction represents part of a whole divided into equal parts.",
    }]);
    return { ok: true, model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite" };
  },
});

export const readDrawing = action({
  args:{image:v.string()},returns:v.string(),
  handler:async(ctx,{image}):Promise<string>=>{
    const student=await ctx.runQuery(api.school.whoAmI,{});
    if(student?.role!=="student")throw new ConvexError("Student access required.");
    if(image.length>1_200_000||!image.startsWith("iVBORw0KGgo")||!/^[A-Za-z0-9+/]+=*$/.test(image))throw new ConvexError("Invalid drawing.");
    if(testingOpenRouter())return testDrawing(image);
    const key=process.env.GEMINI_API_KEY;
    if(!key)throw new ConvexError("Drawing recognition is unavailable.");
    const model=process.env.GEMINI_MODEL||"gemini-3.5-flash-lite";
    const response=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,{
      method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":key},signal:AbortSignal.timeout(20000),
      body:JSON.stringify({systemInstruction:{parts:[{text:drawingInstructions}]},contents:[{role:"user",parts:[{inlineData:{mimeType:"image/png",data:image}}]}],generationConfig:{maxOutputTokens:1024}})
    });
    if(!response.ok)throw new ConvexError("Drawing recognition is unavailable.");
    const body=await response.json();
    const value=body.candidates?.[0]?.content?.parts?.filter((p:{thought?:boolean})=>!p.thought).map((p:{text?:string})=>p.text||"").join("").trim();
    if(!value||value==="?")throw new ConvexError("Could not read the drawing.");
    return value.slice(0,500);
  },
});

export const assignExercise=mutation({
  args:{title:v.string(),question:v.string(),choices:v.array(v.string()),correct:v.number(),grade:v.string(),course:v.string()},
  handler:async(ctx,a)=>{
    const teacher=await member(ctx,"teacher");
    if(!a.title.trim()||a.title.length>100||!a.question.trim()||a.question.length>500||a.choices.length!==3||
      a.choices.some(c=>!c.trim()||c.length>160)||new Set(a.choices.map(c=>c.trim().toLowerCase())).size!==3||
      !Number.isInteger(a.correct)||a.correct<0||a.correct>2||!a.grade.trim()||a.grade.length>20||!a.course.trim()||a.course.length>50)throw new ConvexError("Check the exercise fields.");
    return ctx.db.insert("assignments",{...a,schoolId:teacher.schoolId,teacher:teacher.subject});
  },
});
export const assignedExercises=query({
  args:{grade:v.string(),course:v.string()},
  handler:async(ctx,a)=>{
    const student=await member(ctx,"student");
    const rows=await ctx.db.query("assignments").withIndex("by_scope",q=>q.eq("schoolId",student.schoolId).eq("grade",a.grade).eq("course",a.course)).order("desc").take(50);
    return Promise.all(rows.map(async row=>{
      const attempt=await ctx.db.query("attempts").withIndex("by_assignment_student",q=>q.eq("assignment",row._id).eq("student",student.subject)).unique();
      return {id:row._id,title:row.title,question:row.question,choices:row.choices,...(attempt?{result:attempt.correct}:{})};
    }));
  },
});
export const submitExercise=mutation({
  args:{id:v.id("assignments"),choice:v.number()},
  handler:async(ctx,{id,choice})=>{
    const student=await member(ctx,"student"),row=await ctx.db.get(id);
    if(!row||row.schoolId!==student.schoolId||!Number.isInteger(choice)||choice<0||choice>=row.choices.length)throw new ConvexError("Invalid exercise.");
    const previous=await ctx.db.query("attempts").withIndex("by_assignment_student",q=>q.eq("assignment",id).eq("student",student.subject)).unique();
    if(previous)return previous.correct;
    const identity=await ctx.auth.getUserIdentity(),correct=row.correct===choice;
    await ctx.db.insert("attempts",{assignment:id,schoolId:student.schoolId,student:student.subject,name:identity?.name||student.subject,course:row.course,topic:row.title,selected:choice,correct});
    return correct;
  },
});
export const recentMarks=query({
  args:{},handler:async(ctx)=>{
    const teacher=await member(ctx,"teacher"),rows=await ctx.db.query("attempts").withIndex("by_school",q=>q.eq("schoolId",teacher.schoolId)).order("desc").take(100);
    return rows.map(({student,name,course,topic,correct})=>({student,name,course,topic,correct}));
  },
});

export const askFile = action({
  args:{question:v.string(),language:v.union(v.literal("en"),v.literal("rw"),v.literal("both")),name:v.string(),page:v.number(),text:v.string()},
  returns:v.object({text:v.string(),source:v.union(v.string(),v.null()),webSources,visual:v.null()}),
  handler:async(ctx,a):Promise<{text:string;source:string|null;visual:null}>=>{
    const member=await ctx.runQuery(api.school.whoAmI,{});
    if(member?.role!=="student")throw new ConvexError("Student access required.");
    if(!a.text.trim()||a.text.length>8000||!a.question.trim()||a.question.length>500||!a.name.trim()||a.name.length>110||!Number.isInteger(a.page)||a.page<1||a.page>80)throw new ConvexError("Invalid file question.");
    if(testingOpenRouter()){
      const {answer}=await testAnswer({text:a.question,language:a.language},[{id:"file",title:a.name,page:a.page,excerpt:a.text}]);
      return {...answer,visual:null};
    }
    const answer=await geminiAnswer({text:a.question,language:a.language},[{title:a.name,page:a.page,excerpt:a.text}]);
    return {...answer,visual:null};
  }
});
