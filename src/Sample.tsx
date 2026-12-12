import { useEffect, useState, type ReactNode } from "react";
import { examples } from "../packages/protocol/sample";
import { curriculumAnswer } from "../services/models/curriculum";
import {browserTranscribe} from "./student/transcribe";
import {graphLesson} from "./student/graphLesson";
import { Room } from "./Room";
import type { Language, TurnOutput, ReviewItem, Role, Exercise, Mark } from "./model";

export function Sample({ account }: { account?:ReactNode }) {
  const [live,setLive]=useState(false);
  useEffect(()=>{const controller=new AbortController();void fetch("/_tr_trial/status",{signal:controller.signal}).then(r=>r.ok?r.json():null).then(s=>setLive(s?.enabled===true)).catch(()=>{});return ()=>controller.abort();},[]);
  async function trial(path:string,body:unknown){
    const response=await fetch("/_tr_trial/"+path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
    if(!response.ok){const error=await response.json().catch(()=>null);throw Error(error?.error||"The tutor could not connect. Try again.");}
    return response;
  }
  async function askLive(text:string,language:Language,file?:{name:string;page:number;text:string}):Promise<TurnOutput>{
    return (await trial("answer",{text,language,file})).json();
  }
  const [role,setRole]=useState<Role>("student");
  const [assigned,setAssigned]=useState<(Exercise&{id:string;result?:boolean})[]>([]);
  const [marks,setMarks]=useState<Mark[]>([]);
  const [rows,setRows]=useState<(ReviewItem&{language:"en"|"rw"})[]>(() => examples.map(e=>({...e,id:e.fixtureId,status:"published",language:"en"})));
  return <Room key={role} changeRole={setRole} account={account} workspace={{sample:true, role,
    askAudio:live?(input,signal)=>fetch('/_tr_trial/talk',{method:'POST',signal,headers:{'Content-Type':'application/json'},body:JSON.stringify(input)}):undefined,
    transcribe:browserTranscribe,
    synthesize:live?async text=>(await trial("speech",{text})).arrayBuffer():undefined,
    readDrawing:live?async image=>(await (await trial("drawing",{image})).json()).text:undefined,
    askFile:live?(text,language,file)=>askLive(text,language,file):undefined, assignments:assigned,marks,
    assign:async exercise=>{setAssigned(old=>[{...exercise,id:crypto.randomUUID()},...old]);},
    submit:async(id,choice)=>{const row=assigned.find(r=>r.id===id);if(!row)throw Error("Exercise missing");if(row.result!==undefined)return row.result;
      const correct=choice===row.correct;setAssigned(old=>old.map(r=>r.id===id?{...r,result:correct}:r));setMarks(old=>[{student:"preview",name:"Preview learner",course:"Mathematics",topic:row.title,correct},...old]);return correct;},
    school:live?"OpenRouter test workspace":"Sample workspace", rows,
    ask: async (text,language) => live?askLive(text,language):graphLesson(text,language)??curriculumAnswer({text,language},rows.filter(r=>r.status==="published")),
    review:async row=>setRows(old=>old.map(r=>r.id===row.id?{...r,status:r.status==="pending"?"published":"pending"}:r)),
    add:async batch=>{const key=JSON.stringify(batch);const pages=batch.pages.map(p=>({id:key+p.page,title:batch.title,excerpt:p.text,page:p.page,status:"pending" as const,language:batch.language}));const added=pages.filter(p=>!rows.some(r=>r.id===p.id));setRows(old=>[...added,...old]);return added.length;},
  }}/>;
}
