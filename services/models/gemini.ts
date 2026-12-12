import {z} from "zod";
import type {TurnInput,TurnOutput} from "../../packages/protocol/index.ts";
import {studyInstructions,graphInstructions,webReferences} from "./study.ts";

type Page={title:string;page:number;excerpt:string};
const candidate=z.object({
  content:z.object({parts:z.array(z.object({text:z.string().optional(),thought:z.boolean().optional()}))}),
  groundingMetadata:z.object({groundingChunks:z.array(z.object({web:z.object({
    uri:z.string(),title:z.string().optional(),
  }).optional()})).optional()}).optional(),
});
const reply=z.object({hint:z.string().trim().min(1),quote:z.string()});
export async function geminiAnswer(input:TurnInput,pages:Page[]):Promise<TurnOutput>{
  const key=process.env.GEMINI_API_KEY;
  if(!key)throw Error("The tutor’s Gemini key is missing.");
  const model=process.env.GEMINI_MODEL||"gemini-3.5-flash-lite";
  const response=await fetch("https://generativelanguage.googleapis.com/v1beta/models/"+encodeURIComponent(model)+":generateContent",{
    method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":key},signal:AbortSignal.timeout(45000),
    body:JSON.stringify({
      systemInstruction:{parts:[{text:studyInstructions+graphInstructions+" Answer in the requested language. Return JSON with hint (the answer) and quote (a short exact passage from a supplied page if used, otherwise an empty string)."}]},
      contents:[{role:"user",parts:[{text:JSON.stringify({language:{en:"English",rw:"Kinyarwanda",both:"English and Kinyarwanda"}[input.language],question:input.text,pages:pages.map(({title,page,excerpt})=>({title,page,excerpt}))})}]}],
      tools:[{google_search:{}}],generationConfig:{maxOutputTokens:2048},
    }),
  });
  if(!response.ok)throw Error("Gemini returned HTTP "+response.status);
  const result=candidate.parse((await response.json()).candidates?.[0]);
  const text=result.content.parts.filter(p=>!p.thought).map(p=>p.text||"").join("").trim();
  const value=reply.parse(JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/gi,"")));
  const quote=value.quote.trim();
  const page=quote?pages.find(p=>p.excerpt.includes(quote)):undefined;
  const links=result.groundingMetadata?.groundingChunks?.flatMap(c=>c.web?[{title:c.web.title,url:c.web.uri}]:[])??[];
  return {text:value.hint,source:page?page.title+" · p. "+page.page:null,visual:null,...webReferences(links)};
}
