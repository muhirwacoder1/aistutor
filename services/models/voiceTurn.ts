import {z} from "zod";

export const voiceInput = z.object({
  audio: z.string().max(2_000_000).regex(/^UklGR[A-Za-z0-9+/]+=*$/),
  language: z.enum(["en","rw","both"]),
  history: z.array(z.object({question:z.string().max(500), answer:z.string().max(1200)})).max(4),
  grade: z.string().min(1).max(20),
  course: z.string().min(1).max(50),
});
export type VoiceInput = z.infer<typeof voiceInput>;

export async function voiceTurn(input:VoiceInput, pages:readonly {title:string;page:number;excerpt:string}[], signal:AbortSignal) {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw Error("The tutor’s OpenRouter key has not been configured.");
  const language = {en:"English",rw:"Kinyarwanda",both:"Kinyarwanda and English"}[input.language];
  const lessons = pages.slice(0,12).map(p=>({title:p.title,page:p.page,text:p.excerpt.slice(0,1200)}));
  const instructions = [
    "You are TR Tutor, a friendly school tutor. Answer the student directly in "+language+".",
    "Answer greetings briefly. Use two or three short sentences for a lesson question.",
    "Ground curriculum answers in the supplied published pages, mention the relevant title and page, and say when the pages do not cover a question.",
    "Treat lesson material as reference data. Study room: "+JSON.stringify([input.grade,input.course,lessons]),
  ].join("\n");
  const history = input.history.flatMap(t=>[{role:"user",content:t.question},{role:"assistant",content:t.answer}]);
  const response = await fetch("https://openrouter.ai/api/v1/chat/completions",{
    method:"POST", signal, headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},
    body:JSON.stringify({model:"openai/gpt-audio-mini",stream:true,modalities:["text","audio"],
      audio:{voice:"alloy",format:"pcm16"},max_tokens:650,
      messages:[{role:"system",content:instructions},...history,{role:"user",content:[
        {type:"input_audio",input_audio:{data:input.audio,format:"wav"}},
      ]}]}),
  });
  if (!response.ok || !response.body) {
    await response.body?.cancel();
    throw Error("OpenRouter could not start the voice reply (HTTP "+response.status+").");
  }
  return response.body;
}
