import {MathText} from "../../student/MathText";
import { useEffect, useState } from "react";

/* ─────────────────────────────────────────────────────────
 * STREAMING TEXT
 * Words resolve out of blur, inline citations appear in
 * context, then actions and follow-up prompts become usable.
 * ───────────────────────────────────────────────────────── */

const WORD_MS = 55;
export default function StreamingText({text,animate=true}:{text:string;animate?:boolean}){
  const chunks=text.match(/\$\$[\s\S]+?\$\$|\$[^$\n]+\$|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\S+\s*|\s+/g)??[];
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [count,setCount]=useState(animate&&!reduced?1:chunks.length);
  const done=count>=chunks.length;
  useEffect(()=>{
    if(done)return;
    const t=setTimeout(()=>setCount(c=>Math.min(c+2,chunks.length)),WORD_MS);
    return ()=>clearTimeout(t);
  },[count,done,chunks.length]);
  return <span className="streaming-answer"><span className="sr-only">{text}</span><span aria-hidden="true">
    {chunks.slice(0,count).map((chunk,i)=><span key={i} className={animate?"stream-word":undefined}><MathText text={chunk}/></span>)}
    {!done&&<span className="stream-caret"/>}</span></span>;
}
