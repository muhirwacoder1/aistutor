import {useRef,useState,type CSSProperties} from "react";
import {AudioLines, FolderOpen} from "lucide-react";
type Art={mascot:string;voice:string};
function initial():Art{
  let custom:Partial<Art>={};try{custom=JSON.parse(localStorage.getItem("tr-review-art-v1")||"{}");}catch{/* Optional artwork cache. */}
  const files=import.meta.glob("/src/student/art/*.svg",{eager:true,query:"?url",import:"default"}) as Record<string,string>;
  return {mascot:custom.mascot||files["/src/student/art/Mascot.svg"]||"",voice:custom.voice||files["/src/student/art/talking animation.svg"]||""};
}
function asURL(file:File){return new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(r.error);r.readAsDataURL(file);});}
export function useArtwork(){const [art,set]=useState(initial),[notice,setNotice]=useState("");const picker=useRef<HTMLInputElement>(null);
  const controls=<><button className="subtle" onClick={()=>picker.current?.click()}><FolderOpen size={16}/>Load artwork</button><input hidden type="file" multiple ref={picker} {...{webkitdirectory:""}} onChange={async e=>{
    const files=Array.from(e.currentTarget.files??[]);e.currentTarget.value="";
    const mascot=files.find(f=>f.name.toLowerCase()==="mascot.svg"),voice=files.find(f=>f.name.toLowerCase()==="talking animation.svg");
    if(!mascot||!voice){setNotice("Choose the folder containing Mascot.svg and talking animation.svg.");return;}
    try{const next={mascot:await asURL(mascot),voice:await asURL(voice)};set(next);setNotice("Your artwork is ready.");try{localStorage.setItem("tr-review-art-v1",JSON.stringify(next));}catch{/* Retain for this tab. */}}
    catch{setNotice("The SVG files could not be opened.");}
  }}/>{notice&&<small role="status">{notice}</small>}</>;
  return {art,controls};
}
export function VoiceArt({art,state,level}:{art:Art;state:string;level:number}){
  const audible=state==="listening"||state==="speaking";
  return <div className={"voice-art "+state} style={{"--voice-level":level} as CSSProperties}>
    {art.mascot?<img className="mascot-img" src={art.mascot} alt="TR Tutor mascot"/>:<div className="voice-emblem" aria-label="TR Tutor voice"><div className="fold a"/><div className="fold b"/><div className="fold c"/><div className="fold d"/><div className="emblem-core"><AudioLines/></div></div>}
    {audible&&<div className="voice-trace">{art.voice?<img src={art.voice} alt="Voice activity"/>:<AudioLines/>}</div>}
  </div>;
}
