import { Student } from "./student/Student";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, ArrowUp, ArrowUpRight, BookMarked, BookOpen, BookOpenCheck, ChevronRight, Compass, Globe2, GraduationCap, LibraryBig, Menu, MessageCircle, NotebookPen, PieChart, Plus, Scale, Shapes, X } from "lucide-react";
import BorderBeam from "./vendor/beam/BorderBeam";
import { FractionBoard } from "./components/FractionBoard";
import { Desk, PageCard } from "./Teacher";
import { course, grade, type Workspace, type TurnOutput, type Language } from "./model";
type View = "room" | "shelf" | "desk" | "lab";
const prompts = [
  { title: "Explain a fraction", prompt: "What does one half of a whole mean?", icon: PieChart, color: "apricot" },
  { title: "Compare two fractions", prompt: "Are 1/2 and 2/4 equivalent?", icon: Scale, color: "sage" },
  { title: "Use a number line", prompt: "How do I find a fraction on a number line?", icon: Shapes, color: "lilac" },
];
export function Brand() {return <div className="brand"><span className="brand-icon"><BookOpen size={23} strokeWidth={2.1}/></span><span>TR <i>Tutor</i></span></div>;}
function ClassicRoom({ workspace:w, account, changeRole,startView }:{startView?:View;workspace:Workspace;account?:ReactNode;changeRole?:(role:"student"|"teacher")=>void}) {
  const [view,setView]=useState<View>(startView??(w.role!=="student"?"desk":"room"));
  const [mobile,setMobile]=useState(false),[draft,setDraft]=useState(""),[language,setLanguage]=useState<Language>("en");
  const [turns,setTurns]=useState<{q:string;a:TurnOutput}[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const [lesson,setLesson]=useState(""),[focused,setFocused]=useState(false);
  const input=useRef<HTMLTextAreaElement>(null), thread=useRef<HTMLDivElement>(null);
  const inFlight=useRef(false);
  const published=w.rows.filter(r=>r.status==="published");
  const row=published.find(r=>r.id===lesson);
  const fractionTopic=grade==="P4"&&course.toLowerCase()==="mathematics";
  const nav=(next:View)=>{setMobile(false);setView(next);setLesson("");window.scrollTo({top:0});};
  function switchRole(){changeRole?.(w.role==="student"?"teacher":"student");setMobile(false);}
  async function send(text:string){
    if(inFlight.current||!text.trim())return;
    inFlight.current=true;setBusy(true);setError("");setView("room");
    try{const a=await w.ask(text.trim(),language);setTurns(old=>[...old,{q:text.trim(),a}]);setDraft("");}
    catch{setError("Your question couldn’t be sent. Please try again.");setDraft(text);}
    finally{setBusy(false);inFlight.current=false;}
  }
  useEffect(()=>{if(turns.length)thread.current?.scrollIntoView({behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth",block:"nearest"});},[turns.length]);
  const title=view==="desk"?"Review desk":view==="shelf"?"Lesson shelf":view==="lab"?"Fraction lab":"Study room";
  const navButton=(v:View,label:string,icon:ReactNode)=><button className={view===v?"selected":""} aria-current={view===v?"page":undefined} onClick={()=>nav(v)}>{icon}{label}{view===v&&<span className="nav-dot"/>}</button>;
  return <div className="app"><header className="mobile-head"><Brand/><button className="icon-btn" aria-label={mobile?"Close navigation":"Open navigation"} aria-expanded={mobile} onClick={()=>setMobile(!mobile)}>{mobile?<X/>:<Menu/>}</button></header>
    {mobile&&<button className="scrim" aria-label="Close navigation" onClick={()=>setMobile(false)}/>}
    <aside className={"rail "+(mobile?"open":"")}><Brand/><div className="nav-heading">WORKSPACE</div><nav>
      {w.role==="student"?<>{navButton("room","Study room",<Compass/>)}{navButton("shelf","Lesson shelf",<LibraryBig/>)}{fractionTopic&&navButton("lab","Fraction lab",<Shapes/>)}</>:navButton("desk","Review desk",<NotebookPen/>)}</nav>
      <div className="rail-bottom">{changeRole&&<button className="switch-role" onClick={switchRole}>{w.role==="student"?<GraduationCap/>:<BookOpen/>}{w.role==="student"?"Teacher preview":"Student preview"}<ArrowUpRight size={15}/></button>}
      <div className="rail-profile"><div className="avatar">{w.sample?"TR":<BookOpenCheck size={19}/>}</div><span><strong>{w.sample?"Sample workspace":w.school}</strong><small>{w.sample?"Session only":w.role==="admin"?"School Admin":w.role==="teacher"?"Teacher workspace":"Learner workspace"}</small></span>{account}</div></div>
    </aside><main><div className="topbar"><span><span className="crumb">Workspace</span><ChevronRight size={13}/>{title}</span><div>{w.sample?<span className="sample-tag"><i/>Interactive preview</span>:<span className="sample-tag"><i/>Connected</span>}</div></div>
    <div className="content">{view==="desk"?<Desk workspace={w}/>:view==="shelf"?<>
      <div className="kicker"><BookMarked size={15}/>TEACHER-REVIEWED PAGES</div><h1>Lesson <em>shelf.</em></h1><p className="sub">Browse the source pages available for your questions.</p>
      <div className="table">{published.map((p,i)=><button key={p.id} className="table-row" onClick={()=>setLesson(lesson===p.id?"":p.id)}><span className={"tile-icon "+prompts[i%3].color}><BookOpen size={19}/></span><span><strong>{p.title}</strong><small>{course} · p. {p.page}</small></span><ArrowUpRight size={15}/></button>)}{!published.length&&<p>Your teacher’s published pages will appear here.</p>}</div>
      {w.more&&<button className="outline-btn" disabled={w.busy} onClick={w.more}>Load more pages</button>}{row&&<section className="review-detail"><PageCard row={row}/></section>}</>:view==="lab"?<>
      <div className="kicker"><Shapes size={15}/>VISUAL PRACTICE</div><h1>Fraction <em>lab.</em></h1><p className="sub">Keep the first circle at one half. Change the second until both circles show the same amount.</p>
      <div className="lab-panel"><FractionBoard interactive/></div><button className="dark-btn" onClick={()=>{nav("room");setDraft("How can two different fractions show the same amount?");requestAnimationFrame(()=>input.current?.focus());}}>Ask about this diagram <ArrowRight size={16}/></button></>:<>
      <div className="kicker"><span className="active-dot"/>LEARNING WORKSPACE</div><h1>The study <em>room.</em></h1><p className="sub">Explore a lesson, try an idea, or ask your tutor a question.</p>
      {!turns.length&&fractionTopic&&<section className="hero"><div className="hero-copy"><div className="hero-meta"><BookOpen size={15}/> {grade} MATHEMATICS</div><h2>A closer look<br/>at <em>fractions.</em></h2><button className="paper-btn" onClick={()=>nav("lab")}>Explore the diagram <ArrowUpRight size={16}/></button></div><FractionBoard/></section>}
      {!turns.length&&fractionTopic&&<section><div className="section-head"><h3>Start with a question</h3></div><div className="suggestions">{prompts.map(({title,prompt,icon:Icon,color})=><button key={title} onClick={()=>{setDraft(prompt);input.current?.focus();}}><span className={"tile-icon "+color}><Icon size={20}/></span><strong>{title}</strong><ArrowUpRight className="tile-arrow" size={15}/></button>)}</div></section>}
      {turns.length>0&&<section className="chat"><div className="section-head"><h3>Your conversation</h3><button className="text-btn" onClick={()=>{setTurns([]);setError("");setDraft("");}} disabled={busy}><Plus size={14}/>New conversation</button></div>{turns.map(({q,a},i)=><article key={i}><div className="question"><MessageCircle size={16}/><strong>{q}</strong></div><div className="reply"><div className="tutor-mark"><BookOpen size={16}/></div><div><strong>TR Tutor</strong><p>{a.text}</p>{a.visual&&<div className="mini-bars" aria-label="One half and two fourths shown as equal shaded bars"><span/><span/></div>}{a.webSources?.map(link=><a className="cite" key={link.url} href={link.url} target="_blank" rel="noreferrer">{link.title}</a>)}{a.source&&<span className="cite"><BookMarked size={13}/>{a.source}</span>}</div></div></article>)}<div ref={thread}/></section>}
      <section className="ask"><div className="section-head"><h3>Ask your tutor</h3><span><span className="active-dot"/>{course}</span></div>
      <BorderBeam className="beam-shell" theme="light" size="sm" active={focused||busy} colorVariant="ocean" strength={0.46} borderRadius={16}>
      <form className="composer" onSubmit={e=>{e.preventDefault();void send(draft);}}><textarea ref={input} value={draft} onChange={e=>setDraft(e.target.value)} onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();void send(draft);}}} maxLength={500} aria-label="Your question" placeholder="What would you like to understand?" rows={2}/>
      <div className="composer-tools"><label><Globe2 size={15}/><select aria-label="Answer language" value={language} onChange={e=>setLanguage(e.target.value as Language)}><option value="en">English</option><option value="rw">Kinyarwanda</option><option value="both">Bilingual</option></select></label><button className="send" aria-label="Send question" disabled={busy||!draft.trim()}><ArrowUp size={20}/></button></div></form></BorderBeam>
      {busy&&<p role="status">Finding a lesson page…</p>}{error&&<p role="alert">{error}</p>}</section>
      </>}</div></main></div>;
}

export function Room(props:{workspace:Workspace;account?:ReactNode;changeRole?:(role:"student"|"teacher")=>void}){
  const [lessons,setLessons]=useState(false);
  if(props.workspace.role!=="student")return <ClassicRoom {...props}/>;
  return <>{lessons&&<><button className="legacy-back" onClick={()=>setLessons(false)}>Return to tutor</button><ClassicRoom {...props} startView="shelf"/></>}<div hidden={lessons}><Student shown={!lessons} workspace={props.workspace} account={props.account} teacher={props.changeRole?()=>props.changeRole!("teacher"):undefined} shelf={()=>setLessons(true)}/></div></>;
}
