import {requestWithStudySearch, searchUnavailable, studyInstructions, studySearch, webReferences} from "./study.ts";
import { z } from "zod";
import type { TurnInput, TurnOutput } from "../../packages/protocol/index.ts";

export const testModels = {
  decisions: "perplexity/pplx-decider-v1.3:free",
  embed: "nvidia/nemotron-3.5-embed-8b:free",
  tutor: "nvidia/nemotron-3.5-super-vl:free",
  voice: "heygen/heygen-voice-1-turbo:free",
} as const;
export const testingOpenRouter = () => process.env.TR_TUTOR_PROVIDER === "openrouter-test";
type Page = { id:string; title:string; page:number; excerpt:string };
async function send(path:string, model:string, payload:Record<string,unknown>) {
  const key=process.env.OPENROUTER_API_KEY;
  if (!key) throw Error("Set OPENROUTER_API_KEY on the test backend.");
  const response=await fetch("https://openrouter.ai/api/"+path,{
    method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},
    body:JSON.stringify({model,...payload}),signal:AbortSignal.timeout(45000),
  });
  return response;
}
async function post(path:string, model:string, payload:Record<string,unknown>){
  const response=await send(path,model,payload);
  if (!response.ok) throw Error("OpenRouter "+path+" returned HTTP "+response.status);
  return response;
}
const intent=z.enum(["explain","solve","practice","multipart"]);
async function classify(text:string) {
  const result=await post("alpha/decisions",testModels.decisions,{state:text,questions:{intent:{
    type:"choice",instructions:"Identify the tutoring task. Prefer multipart for multiple distinct questions.",
    criteria:{explain:"Understand a concept",solve:"Work through a specific problem",practice:"Request a practice question",multipart:"Answer more than one question"},
  }}});
  return z.object({answers:z.object({intent:z.object({type:z.literal("choice"),choice:intent})})}).parse(await result.json()).answers.intent.choice;
}
async function embed(input:string[],input_type:"document"|"query") {
  const response=await post("v1/embeddings",testModels.embed,{input,input_type,encoding_format:"float"});
  const {data}=z.object({data:z.array(z.object({index:z.number().int(),embedding:z.array(z.number()).min(1)}))}).parse(await response.json());
  data.sort((a,b)=>a.index-b.index);
  if (data.length!==input.length || data.some((row,i)=>row.index!==i)) throw Error("Incomplete embedding response.");
  return data.map(row=>row.embedding);
}
function cosine(a:number[],b:number[]) {
  if(a.length!==b.length) throw Error("Embedding dimensions differ.");
  let dot=0,normA=0,normB=0;
  for(let i=0;i<a.length;i++){dot+=a[i]*b[i];normA+=a[i]**2;normB+=b[i]**2;}
  if(!normA||!normB)throw Error("Empty embedding.");
  return dot/Math.sqrt(normA*normB);
}
async function retrieve(text:string,pages:Page[]){
  const [[query],docs]=await Promise.all([embed([text],"query"),embed(pages.map(p=>p.title+"\n"+p.excerpt),"document")]);
  return pages.map((page,i)=>({page,score:cosine(query,docs[i])})).sort((a,b)=>b.score-a.score).slice(0,4).map(hit=>hit.page);
}
async function complete(instructions:string,content:unknown,json=false) {
  const generate=(search:boolean)=>send("v1/chat/completions",testModels.tutor,{
    messages:[{role:"system",content:json&&!search?instructions+" "+searchUnavailable:instructions},{role:"user",content}],
    max_tokens:2400,reasoning:{enabled:false},...(search?{tools:[studySearch]}:{}),...(json?{response_format:{type:"json_object"}}:{}),
  });
  const result=json?await requestWithStudySearch(generate):await generate(false);
  if(!result.ok)throw Error("OpenRouter tutor returned HTTP "+result.status);
  return z.object({choices:z.array(z.object({message:z.object({content:z.string().trim().min(1),
    annotations:z.array(z.object({url_citation:z.object({url:z.string(),title:z.string().optional()}).optional()})).optional(),
  })})).min(1)}).parse(await result.json()).choices[0].message;
}
const resultSchema=z.object({parts:z.array(z.object({
  answer:z.string().trim().min(1).max(1800),page:z.number().int().nonnegative().nullable(),quote:z.string().max(240),
})).min(1).max(8)});
export async function testAnswer(input:TurnInput,pages:Page[]):Promise<{answer:TurnOutput;evidence:string[]}> {
  const [task,lessons]=await Promise.all([
    classify(input.text).catch(()=>"explain" as const),
    pages.length>1?retrieve(input.text,pages).catch(()=>pages.slice(0,4)):pages,
  ]);
  const language={en:"English",rw:"Kinyarwanda",both:"English and Kinyarwanda"}[input.language];
  const raw=await complete(studyInstructions+" Answer each distinct question once, in its original order. For solve, show steps. For practice, give an exercise. For explain, use a simple example. Use lesson citations only for parts that use them. Return JSON {parts:[{answer,page,quote}]} with one concise answer per question, a zero-based page index, and a short verbatim supporting quote. For answers from general knowledge or web sources, give the actual explanation with page:null and an empty quote. Write answers in the requested language.",JSON.stringify({task,language,question:input.text,lessons:lessons.map(p=>p.excerpt)}),true);
  const {parts}=resultSchema.parse(JSON.parse(raw.content));
  if(task==="multipart"&&parts.length===1)throw Error("The tutor combined multiple questions into a single answer.");
  const cited=new Set<Page>();
  const lines=parts.map((part,i)=>{
    const page=part.page===null?undefined:lessons[part.page];
    if(part.page!==null&&(!page||!part.quote.trim()||!page.excerpt.includes(part.quote)))throw Error("Unverified lesson citation.");
    if(page)cited.add(page);
    return (parts.length>1?(i+1)+". ":"")+part.answer;
  });
  const used=[...cited];
  return {answer:{text:lines.join("\n\n"),source:used.map(p=>p.title+" · p. "+p.page).join(" / ")||null,visual:null,...webReferences(raw.annotations?.flatMap(a=>a.url_citation?[a.url_citation]:[])??[])},evidence:used.map(p=>p.id)};
}
export async function testDrawing(image:string){
  const text=(await complete("Transcribe only the handwritten question or expression, preserving language and symbols. Return ? for illegible handwriting.",[{type:"image_url",image_url:{url:"data:image/png;base64,"+image}}])).content.slice(0,500);
  if(text==="?")throw Error("Illegible drawing.");
  return text;
}
export async function testSpeech(text:string){
  const response=await post("v1/audio/speech",testModels.voice,{input:text,voice:"nadine",response_format:"pcm"});
  const bytes=await response.arrayBuffer();
  if(!bytes.byteLength||bytes.byteLength%2||bytes.byteLength>12_000_000||response.headers.get("content-type")?.includes("json"))throw Error("Invalid audio response.");
  return bytes;
}
