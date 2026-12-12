import {requestWithStudySearch,searchUnavailable,studyInstructions,studySearch} from "./study.ts";
import {z} from "zod";

export const voiceInput = z.object({
  voice: z.enum(["coral","sage","ash","alloy"]).optional(),
  audio: z.string().max(2_000_000).regex(/^UklGR[A-Za-z0-9+/]+=*$/),
  language: z.enum(["en","rw","both"]),
  history: z.array(z.object({question:z.string().max(500), answer:z.string().max(1200)})).max(4),
  grade: z.string().min(1).max(20),
  course: z.string().min(1).max(50),
});
export type VoiceInput = z.infer<typeof voiceInput>;

// Cache only route capability, never audio, answers or school material.
let retrySearchAfter = 0;

export async function voiceTurn(input:VoiceInput, pages:readonly {title:string;page:number;excerpt:string}[], signal:AbortSignal) {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw Error("The tutor’s OpenRouter key has not been configured.");
  const language = {en:"English",rw:"Kinyarwanda",both:"Kinyarwanda and English"}[input.language];
  const selected=pages.slice(0,12);
  const perPage=Math.min(1200,Math.floor(6000/Math.max(1,selected.length)));
  const lessons=selected.map(p=>({title:p.title,page:p.page,text:p.excerpt.slice(0,perPage)}));
  const instructions = [
    studyInstructions, "Speak in "+language+".",
    "Sound like a warm, attentive tutor talking to one student. Use contractions, natural pauses and varied emphasis. Say math in ordinary words. Lead with the answer and use a familiar example. Avoid canned praise and reading headings aloud. Use one or two short sentences for a simple question. Give more detail when the student asks. Continue naturally from the last exchange.",
    "When you use a source, say its title or organization briefly instead of reading URLs aloud.",
  ].join("\n");
  const history = input.history.flatMap(t=>[{role:"user",content:t.question},{role:"assistant",content:t.answer}]);
  const send=(search:boolean)=>fetch("https://openrouter.ai/api/v1/chat/completions",{
    method:"POST", signal, headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},
    body:JSON.stringify({model:"openai/gpt-audio-mini",stream:true,...(search?{tools:[studySearch]}:{}),modalities:["text","audio"],
      audio:{voice:input.voice??"coral",format:"pcm16"},max_tokens:650,
      messages:[{role:"system",content:search?instructions:instructions+" "+searchUnavailable},...history,{role:"user",content:[
        {type:"input_audio",input_audio:{data:input.audio,format:"wav"}},
        {type:"text",text:JSON.stringify({grade:input.grade,course:input.course,optionalLessonPages:lessons})},
      ]}]}),
  });
  let retried=false;
  const response=Date.now()<retrySearchAfter?await send(false):await requestWithStudySearch(search=>{
    if(!search)retried=true;
    return send(search);
  });
  if(retried&&response.ok)retrySearchAfter=Date.now()+5*60_000;
  if (!response.ok || !response.body) {
    await response.body?.cancel();
    throw Error("OpenRouter could not start the voice reply (HTTP "+response.status+").");
  }
  return response.body;
}
