import {Osmosis} from "./Osmosis";
import {useEffect,useRef,useState,type ReactNode} from "react";
import {DistortionWave} from "distortion-waves";
import {AudioLines,MessageCircle,PencilRuler,GraduationCap,Mic,MicOff,Send,Volume2,Moon,Sun,Settings2,BookOpen,Power,Plus} from "lucide-react";
import BorderBeam from "../vendor/beam/BorderBeam";
import {FractionBoard} from "../components/FractionBoard";
import {course,grade,type Workspace,type TurnOutput,type Language} from "../model";
import {useVoice} from "./useVoice";
import {useArtwork,VoiceArt} from "./Art";
import {MathText} from "./MathText";
import {Board} from "./Board";
import {Quiz} from "./Quiz";
import "./student.css";

const tabs=[["Talk",AudioLines],["Chat",MessageCircle],["Canvas",PencilRuler],["Quizzes",GraduationCap]] as const;
type Tab=typeof tabs[number][0];
type Turn={q:string;a?:TurnOutput;error?:boolean};
function Clock({wake}:{wake:()=>void}){
  const [now,set]=useState(()=>new Date());useEffect(()=>{const id=setInterval(()=>set(new Date()),1000);return ()=>clearInterval(id);},[]);
  return <div className="sleep-room"><time dateTime={now.toISOString()} aria-label={now.toLocaleTimeString()}><span>{String(now.getHours()).padStart(2,"0")}</span><span>{String(now.getMinutes()).padStart(2,"0")}</span></time><button onClick={wake}><Sun size={18}/>Wake tutor</button></div>;
}
export function Student({workspace:w,account,teacher,shelf}:{workspace:Workspace;account?:ReactNode;teacher?:()=>void;shelf:()=>void}){
  const [tab,setTab]=useState<Tab>("Talk"),[side,setSide]=useState(false),[slots,setSlots]=useState<[Tab,Tab]>(["Talk","Chat"]);
  const [settings,setSettings]=useState(false),[sleep,setSleep]=useState(false),[lang,setLang]=useState<Language>("en");
  const [turns,setTurns]=useState<Turn[]>([]),[draft,setDraft]=useState(""),[busy,setBusy]=useState(false);
  const [boardOpen,setBoardOpen]=useState(false);
  const active=useRef<Tab>("Talk"),source=useRef<HTMLElement|null>(null),locked=useRef(false),request=useRef(0);
  const dialog=useRef<HTMLDialogElement>(null),bottom=useRef<HTMLDivElement>(null);
  const voice=useVoice(),{art,controls}=useArtwork();
  useEffect(()=>()=>{request.current++;},[]);
  useEffect(()=>{if(settings)dialog.current?.showModal();else dialog.current?.close();},[settings]);
  useEffect(()=>{if(tab==="Chat")bottom.current?.scrollIntoView({block:"nearest"});},[turns,tab]);
  function navigate(next:Tab,el?:HTMLElement){if(el)source.current=el;if(next===active.current)return;
    voice.stop();voice.setError("");const nextSide=!side;setSlots(prev=>nextSide?[prev[0],next]:[next,prev[1]]);
    active.current=next;setTab(next);setSide(nextSide);if(next==="Canvas")setBoardOpen(true);}
  function rest(){request.current++;locked.current=false;setBusy(false);setTurns(old=>old.filter(t=>t.a||t.error));voice.stop();setSettings(false);setSleep(true);}
  async function send(text:string,spoken=false){
    const q=text.trim();if(!q)return;if(/^turn off[.!?]?$/i.test(q)){rest();return;}if(locked.current)return;
    if(q.length>500){voice.setError("Keep the question under 501 characters.");return;}
    const version=++request.current;locked.current=true;setBusy(true);setDraft("");setTurns(old=>[...old,{q}]);
    try{const answer=await w.ask(q,lang);if(version!==request.current)return;
      setTurns(old=>[...old.slice(0,-1),{q,a:answer}]);if(spoken&&active.current==="Talk")voice.speak(answer.text,lang);}
    catch{if(version===request.current){setTurns(old=>[...old.slice(0,-1),{q,error:true}]);setDraft(q);voice.setError("Your question could not be sent. Try again in Chat.");}}
    finally{if(version===request.current){locked.current=false;setBusy(false);}}
  }
  function mic(){if(voice.state!=="idle")voice.stop();else void voice.listen(lang,text=>void send(text,active.current==="Talk"));}
  const phase=busy?"thinking":voice.state,last=turns.at(-1);
  function scene(name:Tab,visible:boolean){
    return <div aria-hidden={!visible} inert={!visible} className={"scene scene-"+name.toLowerCase()}>
    {name==="Talk"?<section className="talk-page"><div className="talk-greet"><span className="eyebrow">{grade} · {course}</span><h1>{w.firstName?"Hello, "+w.firstName+".":"Hello, learner."}</h1></div>
      <VoiceArt art={art} state={phase} level={voice.level}/>
      <div className="talk-foot"><h2 aria-live="polite">{busy?"Thinking…":voice.state==="listening"?"I’m listening.":voice.state==="speaking"?"Speaking…":"What’s on your mind?"}</h2>
      {(voice.heard||voice.error||last?.a)&&<p className="talk-caption" aria-live="polite">{voice.error||voice.heard||last?.a?.text}</p>}
      <BorderBeam theme="light" size="line" active={phase!=="idle"} borderRadius={40}><button className="mic-cta" disabled={busy} onClick={mic}>{voice.state==="idle"?<Mic size={18}/>:<MicOff size={18}/>} {voice.state==="idle"?"Start talking":"Stop "+voice.state}</button></BorderBeam></div></section>:
    name==="Chat"?<section className="chat-page"><div className="section-title"><h1>Chat</h1><button className="subtle" onClick={e=>navigate("Canvas",e.currentTarget)}><PencilRuler size={16}/>Canvas</button></div>
      <div className="chat-scroll"><div className="thread">{!turns.length&&<div className="chat-empty"><MessageCircle size={28}/><h2>Ask your tutor.</h2><p>Start with a question from class.</p><button onClick={()=>void send("Are 1/2 and 2/4 equivalent?")}>Compare two fractions</button></div>}
      {turns.map((t,i)=><article key={i}><div className="bubble user-bubble"><MathText text={t.q}/></div><div className="tutor-line">{art.mascot?<img src={art.mascot} alt=""/>:<AudioLines size={21}/>}<span>TR Tutor</span></div>
        <div className="bubble reply">{t.a?<><MathText text={t.a.text}/>{t.a.visual&&<FractionBoard interactive/>}{/\bosmosis\b/i.test(t.q)&&<Osmosis/>}{t.a.source&&<small>{t.a.source}</small>}<button aria-label="Read answer aloud" className="read-aloud" onClick={()=>voice.speak(t.a!.text,lang)}><Volume2 size={16}/></button></>:t.error?<button onClick={()=>void send(t.q)}>Retry question</button>:<span role="status">Thinking…</span>}</div></article>)}<div ref={visible?bottom:undefined}/></div></div>
      {voice.state!=="idle"&&art.voice&&<img className="chat-voice-svg" src={art.voice} alt={voice.state} style={{transform:`scaleY(${.55+voice.level})`}}/>}
      {voice.heard||voice.error?<p role="status">{voice.error||voice.heard}</p>:null}
      <form className="composer" onSubmit={e=>{e.preventDefault();void send(draft);}}><button type="button" aria-label="Open drawing canvas" onClick={e=>navigate("Canvas",e.currentTarget)}><Plus/></button><input aria-label="Message your tutor" maxLength={500} placeholder="Message your tutor…" value={draft} onChange={e=>setDraft(e.target.value)}/><button type="button" aria-label={voice.state==="idle"?"Dictate question":"Stop audio"} onClick={mic} disabled={busy}>{voice.state==="idle"?<Mic/>:<MicOff/>}</button><button className="send" aria-label="Send question" disabled={!draft.trim()||busy}><Send size={18}/></button></form></section>:
    <div className="scene-placeholder" />}</div>;
  }
  const nav=<nav className="island" aria-label="Study modes">{tabs.map(([label,Icon])=><button key={label} className={tab===label?"selected":""} aria-current={tab===label?"page":undefined} onClick={e=>navigate(label,e.currentTarget)}><Icon size={18}/><span>{label}</span></button>)}</nav>;
  return <div className="student">{sleep?<Clock wake={()=>setSleep(false)}/>:<>
    <header className="student-head"><div className="wordmark"><span><AudioLines size={18}/></span>TR Tutor</div><div className="head-actions">{account}<button className="icon-round" aria-label="Workspace settings" onClick={()=>setSettings(true)}><Settings2 size={18}/></button></div></header>
    <div className="stage"><DistortionWave className="study-wave" revealed={side} source={source} type="vertical" palette="colorful" reducedMotion="system" resolution={1} live={false} overlay={nav} revealedContent={scene(slots[1],side)}>{scene(slots[0],!side)}</DistortionWave>
      {boardOpen&&<div hidden={tab!=="Canvas"} className="extra-screen"><Board read={w.readDrawing} busy={busy} ask={q=>{navigate("Chat");void send(q);}}/></div>}
      <div hidden={tab!=="Quizzes"} className="extra-screen"><Quiz workspace={w}/></div>
    </div>
    <dialog ref={dialog} onCancel={()=>setSettings(false)} onClose={()=>setSettings(false)}><div className="section-title"><h2>Workspace</h2><button className="subtle" onClick={()=>setSettings(false)}>Done</button></div><p>{w.school}</p>
      <label>Answer language<select value={lang} onChange={e=>setLang(e.target.value as Language)}><option value="en">English</option><option value="rw">Kinyarwanda</option><option value="both">English + Kinyarwanda</option></select></label>
      <div className="settings-actions">{controls}<button className="subtle" onClick={()=>{setSettings(false);voice.stop();shelf();}}><BookOpen size={16}/>Lessons & fraction lab</button>{teacher&&<button className="subtle" onClick={teacher}><GraduationCap size={16}/>Teacher preview</button>}<button className="subtle" onClick={rest}><Power size={16}/>Turn off</button></div></dialog>
    </>}{!sleep&&tab==="Talk"&&<button className="sleep-shortcut" aria-label="Put tutor to sleep" onClick={rest}><Moon size={16}/></button>}</div>;
}
