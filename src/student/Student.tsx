import {Osmosis} from "./Osmosis";
import {useEffect,useRef,useState,type ReactNode} from "react";
import {Stage} from "./Stage";
import PromptBar from "../vendor/ui/PromptBar";
import ThinkingState from "../vendor/ui/ThinkingState";
import StreamingText from "../vendor/ui/StreamingText";
import {validateFile,readAttachment,fileHint} from "./attachments";
import "../vendor/ui/theme.css";
import {AudioLines,MessageCircle,PencilRuler,GraduationCap,Search,PanelLeft,Volume2,Moon,Sun,Settings2,BookOpen,Power,Plus,LibraryBig,LayoutGrid} from "lucide-react";
import {answerMotion,type AnswerCue} from "./motion";
import {FractionBoard} from "../components/FractionBoard";
import {course,grade,type Workspace,type TurnOutput,type Language} from "../model";
import {useVoice} from "./useVoice";
import {useArtwork,VoiceArt,VoiceWave} from "./Art";
import {MathText} from "./MathText";
import {Board, type PlotRequest} from "./Board";
import {Overview} from "./Overview";
import {Graph} from "./Graph";
import {findGraph} from "./graphs";
import {Quiz} from "./Quiz";
import {Talk} from "./Talk";
import "./student.css";
import "./studio.css";

const tabs=[["Overview",LayoutGrid],["Canvas",PencilRuler],["Chat",MessageCircle],["Quizzes",GraduationCap],["Talk",AudioLines]] as const;
type Tab=typeof tabs[number][0];
type Turn={q:string;file?:File;id?:number;a?:TurnOutput;error?:string};
function Clock({wake}:{wake:()=>void}){
  const [now,set]=useState(()=>new Date());useEffect(()=>{const id=setInterval(()=>set(new Date()),1000);return ()=>clearInterval(id);},[]);
  return <div className="sleep-room"><time dateTime={now.toISOString()} aria-label={now.toLocaleTimeString()}><span>{String(now.getHours()).padStart(2,"0")}</span><span>{String(now.getMinutes()).padStart(2,"0")}</span></time><button onClick={wake}><Sun size={18}/>Wake tutor</button></div>;
}
export function Student({workspace:w,account,teacher,shelf,shown=true}:{shown?:boolean;workspace:Workspace;account?:ReactNode;teacher?:()=>void;shelf:()=>void}){
  const [tab,setTab]=useState<Tab>("Overview");
  const [plotRequest,setPlotRequest]=useState<PlotRequest>();
  const [settings,setSettings]=useState(false),[sleep,setSleep]=useState(false),[lang,setLang]=useState<Language>("en");
  const [turns,setTurns]=useState<Turn[]>([]),[draft,setDraft]=useState(""),[busy,setBusy]=useState(false);
  const [archive,setArchive]=useState<{id:number;turns:Turn[]}[]>([]);
  const [chatId,setChatId]=useState(0),nextChat=useRef(0);
  const [search,setSearch]=useState(""),[railOpen,setRailOpen]=useState(false);
  const conversations=[...(turns.length?[{id:chatId,turns}]:[]),...archive].sort((a,b)=>b.id-a.id);
  function switchChat(id?:number){
    if(locked.current)return;
    setRailOpen(false);
    if(id===chatId)return;
    const target=archive.find(item=>item.id===id);
    if(id!==undefined&&!target)return;
    voice.stop();voice.setError("");setCue(undefined);setFile(undefined);setFileError("");setDraft("");
    setArchive(previous=>[...(turns.length?[{id:chatId,turns}]:[]),...previous.filter(item=>item.id!==id)]);
    setTurns(target?.turns??[]);setChatId(target?.id??++nextChat.current);
  }
  const [cue,setCue]=useState<AnswerCue>();
  const [file,setFile]=useState<File>();
  const [fileError,setFileError]=useState("");
  const active=useRef<Tab>("Overview"),locked=useRef(false),request=useRef(0);
  const dialog=useRef<HTMLDialogElement>(null),bottom=useRef<HTMLDivElement>(null);
  const voice=useVoice(w.synthesize,w.transcribe),{art,controls}=useArtwork();
  useEffect(()=>()=>{request.current++;},[]);
  useEffect(()=>{if(settings)dialog.current?.showModal();else dialog.current?.close();},[settings]);
  useEffect(()=>{if(tab==="Chat")bottom.current?.scrollIntoView({block:"nearest"});},[turns,tab]);
  const enteringTalk=useRef(false);
  function navigate(next:Tab){if(next===active.current)return;
    enteringTalk.current=next==="Talk";
    voice.stop();setCue(undefined);voice.setError("");active.current=next;setTab(next);}
  function rest(){setCue(undefined);request.current++;locked.current=false;setBusy(false);setTurns(old=>old.filter(t=>t.a||t.error));voice.stop();setSettings(false);setSleep(true);}
  async function send(text:string,spoken=false,attachment?:File){
    const q=text.trim()||(attachment?"Help me understand this file.":"");if(!q)return;if(!attachment&&/^turn off[.!?]?$/i.test(q)){rest();return;}if(locked.current)return;
    if(q.length>500){voice.setError("Keep the question under 501 characters.");return;}
    const version=++request.current;setCue(undefined);locked.current=true;setBusy(true);setDraft("");setFileError("");if(attachment)setFile(undefined);setTurns(old=>[...old,{q,file:attachment}]);
    try{let answer:TurnOutput;
      if(attachment){
        const passage=await readAttachment(attachment,q);
        if(version!==request.current)return;
        answer=w.askFile?await w.askFile(q,lang,passage):fileHint(passage,q,lang);
      }else answer=await w.ask(q,lang);if(version!==request.current)return;
      setTurns(old=>[...old.slice(0,-1),{q,id:version,file:attachment,a:answer}]);setCue({turn:version,motion:answerMotion(answer.text)});if(spoken&&active.current==="Talk")voice.speak(answer.text,lang);}
    catch(e){if(version===request.current){
      const error=attachment&&e instanceof Error&&!e.message.includes("Server Error")?e.message:"Your question could not be sent. Try again.";
      setTurns(old=>[...old.slice(0,-1),{q,file:attachment,error}]);setDraft(q);if(attachment)setFile(attachment);else voice.setError(e instanceof Error&&w.synthesize?e.message:error);
    }}
    finally{if(version===request.current){locked.current=false;setBusy(false);}}
  }
  function mic(){
    setCue(undefined);
    if(voice.state!=="idle"){voice.finish();return;}
    void voice.listen(lang,text=>{if(active.current==="Chat"&&file&&!/^turn off[.!?]?$/i.test(text.trim()))setDraft(text);else void send(text,active.current==="Talk");});}
  function scene(name:Tab,visible:boolean){
    return <div aria-hidden={!visible} inert={!visible} className={"scene scene-"+name.toLowerCase()}>
    {name==="Overview"?<Overview w={w} go={navigate} shelf={shelf} plot={equation=>{setPlotRequest({equation,id:crypto.randomUUID()});navigate("Canvas");}}/>:name==="Talk"?(visible&&shown&&!settings&&<Talk entering={enteringTalk} key={lang} workspace={w} language={lang} art={art} disabled={busy} history={turns.filter(t=>t.a).slice(-4).map(t=>({question:t.q,answer:t.a!.text}))}
      onAnswer={(q,text)=>setTurns(previous=>[...previous,{q,a:{text,source:null,visual:null}}])}/>):name==="Chat"?<section className="chat-workspace" aria-label="Tutor chat">
      {railOpen&&<button className="rail-scrim" aria-label="Close chat sidebar" onClick={()=>setRailOpen(false)}/>}
      <aside className={"chat-rail"+(railOpen?" open":"")} aria-label="Chat sidebar">
        <div className="rail-title"><span className="rail-mark"><MessageCircle size={17}/></span>Study room</div>
        <label className="chat-search"><Search size={15}/><input aria-label="Search chats" placeholder="Search chats" value={search} onChange={e=>setSearch(e.target.value)}/></label>
        <button className="rail-link" onClick={()=>{setRailOpen(false);voice.stop();shelf();}}><LibraryBig size={17}/>Lessons</button>
        <button className="rail-link" onClick={()=>{setRailOpen(false);navigate("Canvas");}}><PencilRuler size={17}/>Canvas</button>
        <div className="rail-history"><h2>Recent chats</h2>
        {conversations.filter(c=>c.turns.some(t=>t.q.toLowerCase().includes(search.trim().toLowerCase()))).map(c=><button key={c.id} disabled={busy} aria-current={c.id===chatId?"page":undefined} title={c.turns[0].q} onClick={()=>switchChat(c.id)}><MessageCircle size={14}/><span>{c.turns[0].q}</span></button>)}
        {!conversations.length?<p>Your chats will appear here.</p>:!conversations.some(c=>c.turns.some(t=>t.q.toLowerCase().includes(search.trim().toLowerCase())))&&<p>No matching chats.</p>}</div>
      </aside>
      <div className={"chat-panel"+(turns.length?"":" is-empty")}>
        <header className="chat-top"><button className="rail-toggle" aria-label="Open chat sidebar" aria-expanded={railOpen} onClick={()=>setRailOpen(true)}><PanelLeft size={18}/></button><span className="tutor-chip"><span/>TR Tutor</span><button className="new-chat" disabled={busy} onClick={()=>{switchChat();document.querySelector<HTMLTextAreaElement>(".chat-panel textarea")?.focus();}}><Plus size={15}/>New chat</button></header>
        {!turns.length&&<div className="chat-welcome"><div className="greeting-mascot"><VoiceArt art={art} state="idle" small/></div><h1>{w.firstName?"Hello, "+w.firstName+".":"Hello, learner."}<br/>What shall we <em>learn today?</em></h1></div>}
        {turns.length>0&&<div className="chat-scroll"><div className="thread">
      {turns.map((t,i)=><article key={i}><div className="bubble user-bubble">{t.file&&<small className="file-label">{t.file.name}</small>}<MathText text={t.q}/></div><div className="tutor-line"><VoiceArt art={art} small state={!t.a&&!t.error?"thinking":"idle"} cue={visible&&t.id===cue?.turn?cue:undefined}/><span>TR Tutor</span></div>
        <div className="bubble reply">{t.a?<><StreamingText text={t.a.text} animate={i===turns.length-1}/>{findGraph(t.q,t.a.text)&&<Graph graph={findGraph(t.q,t.a.text)!}/>}{t.a.visual&&<FractionBoard interactive/>}{/\bosmosis\b/i.test(t.q)&&<Osmosis/>}{t.a.source&&<small>{t.a.source}</small>}{t.a.webSources?.map(link=><small key={link.url}><a href={link.url} target="_blank" rel="noreferrer">{link.title}</a></small>)}<button aria-label="Read answer aloud" className="read-aloud" onClick={()=>voice.speak(t.a!.text,lang)}><Volume2 size={16}/></button></>:t.error?<><p role="alert">{t.error}</p><button onClick={()=>void send(t.q,false,t.file)}>Retry question</button></>:<ThinkingState pending active={t.file?"Reading your file":"Thinking"} rows={[{primary:t.file?t.file.name:"Preparing a lesson response"}]}/>}</div></article>)}<div ref={visible?bottom:undefined}/></div></div>}
      {voice.heard||voice.error?<p role="status">{voice.error||voice.heard}</p>:null}
      {fileError&&<p role="alert">{fileError}</p>}
      <PromptBar draft={draft} setDraft={setDraft} attachment={file?.name} onRemove={()=>{setFile(undefined);setFileError("");}} onChoose={next=>{
        try{validateFile(next);setFile(next);setFileError("");}catch(e){setFileError(e instanceof Error?e.message:"Unsupported file.");}
      }} onCanvas={()=>navigate("Canvas")} onSend={()=>void send(draft,false,file)} busy={busy} listening={voice.state!=="idle"} meter={<VoiceWave corners={art.corners} levels={voice.levels} active/>} onMic={mic} language={lang} onLanguage={setLang}/>
      </div></section>:name==="Canvas"?<Board w={w} language={lang} plotRequest={plotRequest} visible={visible}/>:<Quiz workspace={w}/>}</div>;
  }
  const nav=<nav className="studio-nav" aria-label="Study modes">{tabs.map(([label,Icon])=><button key={label} className={tab===label?"selected":""} aria-current={tab===label?"page":undefined} onClick={()=>navigate(label)}><Icon size={18}/><span>{label}</span></button>)}</nav>;
  return <div className="student studio-shell">{sleep?<Clock wake={()=>setSleep(false)}/>:<>
    <header className="studio-header"><button aria-label="TR Tutor overview" className="studio-brand" onClick={()=>navigate("Overview")}><span className="brand-tile"><i/><i/><i/><i/></span>TR Tutor</button>{nav}<div className="head-actions"><button className="lesson-shortcut" aria-label="Lessons" onClick={()=>{voice.stop();shelf();}}><LibraryBig size={16}/><span>Lessons</span></button>{account}<button className="icon-round" aria-label="Workspace settings" onClick={()=>setSettings(true)}><Settings2 size={17}/></button></div></header>
    <div className="studio-stage"><Stage mode={tab} render={name=>scene(name,name===tab)}/></div>
    <dialog ref={dialog} onCancel={()=>setSettings(false)} onClose={()=>setSettings(false)}><div className="section-title"><h2>Workspace</h2><button className="subtle" onClick={()=>setSettings(false)}>Done</button></div><p>{w.school}</p>
      <label>Answer language<select value={lang} onChange={e=>setLang(e.target.value as Language)}><option value="en">English</option><option value="rw">Kinyarwanda</option><option value="both">English + Kinyarwanda</option></select></label>
      <div className="settings-actions">{controls}<button className="subtle" onClick={()=>{setSettings(false);voice.stop();shelf();}}><BookOpen size={16}/>Lessons & fraction lab</button>{teacher&&<button className="subtle" onClick={teacher}><GraduationCap size={16}/>Teacher preview</button>}<button className="subtle" onClick={rest}><Power size={16}/>Turn off</button></div></dialog>
    </>}{!sleep&&tab==="Talk"&&<button className="sleep-shortcut" aria-label="Put tutor to sleep" onClick={rest}><Moon size={16}/></button>}</div>;
}
