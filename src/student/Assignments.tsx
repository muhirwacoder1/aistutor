import RecordsTable from "../vendor/ui/RecordsTable";
import {useState,type FormEvent} from "react";
import {grade,course,type Workspace} from "../model";
export function Assignments({w}:{w:Workspace}){
  const [sending,setSending]=useState(""),[err,setErr]=useState("");
  const [choices,setChoices]=useState<Record<string,number>>({});
  if(!w.assignments?.length)return null;
  async function submit(id:string,n:number){setSending(id);setErr("");try{await w.submit?.(id,n);}catch{setErr("Could not submit. Please try again.");}finally{setSending("");}}
  return <section className="assigned"><h2>From your teacher</h2>{w.assignments.map(a=><article className="quiz-card" key={a.id}>
    <strong>{a.title}</strong><p>{a.question}</p>
    {a.result===undefined?<><fieldset className="answer-options"><legend>Choose one answer</legend>{a.choices.map((choice,i)=><label key={i} data-state={choices[a.id]===i?"selected":"plain"}><input type="radio" name={"assignment-"+a.id} checked={choices[a.id]===i} disabled={!!sending} onChange={()=>setChoices(old=>({...old,[a.id]:i}))}/>{choice}</label>)}</fieldset>
      <button className="ink-button" disabled={!!sending||choices[a.id]===undefined||!w.submit} onClick={()=>void submit(a.id,choices[a.id])}>{sending===a.id?"Submitting…":"Submit answer"}</button></>:<p role="status">{a.result?"Correct · submitted":"Submitted · review this topic with your teacher"}</p>}
    </article>)}{err&&<p role="alert">{err}</p>}</section>;
}
export function TeacherQuizzes({w}:{w:Workspace}){
  const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[info,setInfo]=useState("");
  async function publish(e:FormEvent<HTMLFormElement>){e.preventDefault();const f=new FormData(e.currentTarget);
    setBusy(true);setInfo("");try{await w.assign!({title:String(f.get("title")),question:String(f.get("question")),choices:[0,1,2].map(i=>String(f.get("c"+i))),correct:Number(f.get("correct"))});setOpen(false);setInfo("Published to student Quizzes.");}
    catch{setInfo("Could not publish. Check that each answer choice is different and retry.");}finally{setBusy(false);}
  }
  const groups=new Map<string,{name:string;course:string;total:number;correct:number}>();
  for(const m of w.marks??[]){const key=JSON.stringify([m.student,m.course]);const row=groups.get(key)??{name:m.name,course:m.course,total:0,correct:0};row.total++;row.correct+=Number(m.correct);groups.set(key,row);}
  return <section className="teacher-quizzes"><div className="row-between"><h2>Class quizzes</h2><button className="outline-btn" onClick={()=>setOpen(!open)}>{open?"Close":"Create exercise"}</button></div>
    {open&&<form className="import-panel" onSubmit={publish}><strong>Assign to {grade} · {course}</strong><label>Topic<input name="title" required maxLength={100}/></label><label>Question<textarea name="question" required maxLength={500}/></label>{[0,1,2].map(i=><label key={i}>Choice {i+1}<input name={"c"+i} required maxLength={160}/></label>)}<label>Correct choice<select name="correct">{[0,1,2].map(i=><option key={i} value={i}>{i+1}</option>)}</select></label><button className="dark-btn" disabled={busy}>Publish exercise</button></form>}
    {info&&<p role="status">{info}</p>}
    <h3>Student progress</h3>{groups.size?<><small>Based on the latest 100 class submissions.</small><RecordsTable rows={Array.from(groups,([id,r])=>({id,...r}))}/></>:<p>Scores appear here when students submit an assigned exercise.</p>}
  </section>;
}
