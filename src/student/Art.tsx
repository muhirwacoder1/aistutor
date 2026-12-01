import {useId,useLayoutEffect,useRef,useState,type CSSProperties} from "react";
import {FolderOpen} from "lucide-react";
import mascotSource from "./art/Mascot.svg?raw";
import waveSource from "./art/talking animation.svg?raw";
import {silence,type AnswerCue} from "./motion";

const svgNS="http://www.w3.org/2000/svg";
function parseSVG(raw:string){
  const root=new DOMParser().parseFromString(raw,"image/svg+xml").documentElement;
  if(root.localName!=="svg"||root.namespaceURI!==svgNS)throw Error("Choose an SVG file.");
  return root;
}
function imageLayer(nodes:Element[],viewBox:string){
  const svg=document.createElementNS(svgNS,"svg");
  svg.setAttribute("viewBox",viewBox);svg.setAttribute("fill","none");
  for(const node of nodes)svg.appendChild(node.cloneNode(true));
  // An image only needs static drawing primitives. Never run the export's timeline.
  const shapes=new Set(["g","defs","linearGradient","radialGradient","stop","ellipse","circle","path","rect","polygon","polyline","line","clipPath"]);
  for(const node of svg.querySelectorAll("*")){
    if(!shapes.has(node.localName)){node.remove();continue;}
    for(const a of Array.from(node.attributes)){
      if(/^on/i.test(a.name)||a.localName==="href"||a.name==="style"||/url\(\s*[^#]/i.test(a.value))node.removeAttribute(a.name);
    }
  }
  return "data:image/svg+xml;charset=utf-8,"+encodeURIComponent(new XMLSerializer().serializeToString(svg));
}
function prepareArt(mascot:string,wave:string){
  const root=parseSVG(mascot),groups=Array.from(root.children).filter(n=>n.localName==="g");
  const defs=Array.from(root.children).filter(n=>n.localName==="defs");
  // The supplied export repeats i1 for the body, face, highlight and neutral eyes.
  // Later layers are the example expressions and their illustrated control panel.
  const original=groups.slice(0,4).length===4&&groups.slice(0,4).every(g=>g.id==="i1")&&!!groups[3].querySelector('[id="i6"]');
  const view=original?"183 183 334 334":root.getAttribute("viewBox")||"0 0 700 700";
  const body=imageLayer(original?[...defs,...groups.slice(0,3)]:Array.from(root.children),view);
  const eyes=original?imageLayer([groups[3]],view):undefined;
  const bars=Array.from(parseSVG(wave).querySelectorAll("rect")).slice(0,5);
  if(!bars.length)throw Error("The voice SVG needs rounded waveform bars.");
  const corners=bars.map(bar=>Math.min(.5,Math.max(0,Number(bar.getAttribute("rx")||0)/Math.max(1,Number(bar.getAttribute("width"))))));
  return {body,eyes,corners};
}
type Art=ReturnType<typeof prepareArt>;
function readCached(){
  try{
    const stored=JSON.parse(localStorage.getItem("tr-art-source-v2")||"null");
    if(stored)return prepareArt(stored.mascot,stored.voice);
    const old=JSON.parse(localStorage.getItem("tr-review-art-v1")||"null");
    if(old?.mascot?.startsWith("data:image/svg+xml;base64,")&&old?.voice?.startsWith("data:image/svg+xml;base64,")){
      return prepareArt(atob(old.mascot.split(",")[1]),atob(old.voice.split(",")[1]));
    }
  }catch{/* A missing or invalid cached import falls back to the bundled mascot. */}
  return prepareArt(mascotSource,waveSource);
}
export function useArtwork(){
  const [art,set]=useState(readCached),[notice,setNotice]=useState("");const picker=useRef<HTMLInputElement>(null);
  const controls=<><button className="subtle" onClick={()=>picker.current?.click()}><FolderOpen size={16}/>Load artwork</button><input hidden type="file" multiple ref={picker} {...{webkitdirectory:""}} onChange={async e=>{
    const files=Array.from(e.currentTarget.files??[]);e.currentTarget.value="";
    const mascot=files.find(f=>f.name.toLowerCase()==="mascot.svg"),voice=files.find(f=>f.name.toLowerCase()==="talking animation.svg");
    if(!mascot||!voice){setNotice("Choose the folder containing Mascot.svg and talking animation.svg.");return;}
    try{const raw={mascot:await mascot.text(),voice:await voice.text()};set(prepareArt(raw.mascot,raw.voice));setNotice("Your artwork is ready.");try{localStorage.setItem("tr-art-source-v2",JSON.stringify(raw));}catch{/* The tab still has the artwork. */}}
    catch{setNotice("The mascot or waveform could not be opened.");}
  }}/>{notice&&<small role="status">{notice}</small>}</>;
  return {art,controls};
}
const gestures={
  jump:["translateY(0) scale(1)","translateY(2%) scale(1.032,.956)","translateY(-14%) scale(.985,1.035)","translateY(0) scale(1.024,.973)","translateY(0) scale(1)"],
  nod:["translateY(0)","translateY(5%) scaleY(.93)","translateY(-1%) scaleY(1.015)","translateY(0)"],
  shake:["translateX(0) rotate(0)","translateX(-3%) rotate(-7deg)","translateX(3%) rotate(6deg)","translateX(-1%) rotate(-2deg)","translateX(0) rotate(0)"],
};
export function VoiceArt({art,state,level=0,cue,small=false}:{art:Art;state:string;level?:number;cue?:AnswerCue;small?:boolean}){
  const puppet=useRef<HTMLSpanElement>(null),shadow=useRef<HTMLSpanElement>(null);
  useLayoutEffect(()=>{
    const el=puppet.current;
    if(!cue||!el||!el.animate||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    const duration=cue.motion==="jump"?540:850;
    const poses=cue.motion==="jump"?gestures.jump:[...gestures.jump,...gestures[cue.motion].slice(1)];
    const animation=el.animate(poses.map(transform=>({transform})),{duration,easing:"ease-in-out"});
    const ground=shadow.current?.animate([{transform:"scaleX(1)",opacity:.25},{transform:"scaleX(.73)",opacity:.12,offset:cue.motion==="jump"?.5:.3},{transform:"scaleX(1)",opacity:.25}],{duration});
    return ()=>{animation.cancel();ground?.cancel();};
  },[cue]);
  return <div className={"conversation-mascot"+(small?" small":"")} data-phase={state} style={{"--level":level} as CSSProperties} role={small?undefined:"img"} aria-label={small?undefined:"TR Tutor mascot"} aria-hidden={small||undefined}>
    <span className="mascot-ground" ref={shadow}/>
    <span className="mascot-puppet" ref={puppet}><span className="mascot-pose"><img src={art.body} alt="" draggable={false}/>
    {art.eyes&&<img className="mascot-eyes" src={art.eyes} alt="" draggable={false}/>}</span></span>
  </div>;
}
/** The five rounded bars from the voice asset, coloured and sized by the live signal. */
export function VoiceWave({corners,levels=silence,active=false}:{corners:Art["corners"];levels?:readonly number[];active?:boolean}){
  const id=useId().replace(/:/g,""),width=5,step=8;
  return <svg className="voice-meter" viewBox={`0 0 ${step*corners.length} 32`} aria-hidden="true">
    <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1" gradientUnits="objectBoundingBox"><stop stopColor="#74f3f2"/><stop offset=".5" stopColor="#c9adff"/><stop offset="1" stopColor="#ff91d4"/></linearGradient></defs>
    {corners.map((r,i)=>{const h=active?[6,8,10,8,6][i]+20*(levels[i]||0):[8,13,19,13,8][i];return <rect key={i} fill={`url(#${id})`} x={i*step+1.5} y={(32-h)/2} rx={width*r} width={width} height={h}/>;})}
  </svg>;
}
