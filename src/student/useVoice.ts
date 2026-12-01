import {useEffect, useRef, useState} from "react";

interface Recognition {
  lang:string; interimResults:boolean; continuous:boolean;
  onresult: ((e:{results:ArrayLike<{isFinal:boolean;0:{transcript:string}}>})=>void)|null;
  onerror: ((e:{error:string})=>void)|null;
  onend:(()=>void)|null; start():void; abort():void;
}
type VoiceWindow = Window & {SpeechRecognition?:new()=>Recognition; webkitSpeechRecognition?:new()=>Recognition};

export function useVoice() {
  const [state,setState]=useState<"idle"|"listening"|"speaking">("idle");
  const [heard,setHeard]=useState(""), [level,setLevel]=useState(0), [error,setError]=useState("");
  const recognition=useRef<Recognition|null>(null), revision=useRef(0);
  const stream=useRef<MediaStream|null>(null), context=useRef<AudioContext|null>(null), frame=useRef(0);
  function release(){
    cancelAnimationFrame(frame.current);
    stream.current?.getTracks().forEach(t=>t.stop()); stream.current=null;
    if(context.current) void context.current.close().catch(()=>{}); context.current=null;
  }
  function stop(){
    revision.current++;
    const r=recognition.current; recognition.current=null;
    if(r){r.onend=null;r.onresult=null;r.onerror=null;r.abort();}
    release(); window.speechSynthesis?.cancel();setLevel(0);setState("idle");setHeard("");
  }
  useEffect(()=>stop,[]);
  async function listen(language:string,onText:(text:string)=>void){
    stop();setError("");
    const win=window as VoiceWindow, Ctor=win.SpeechRecognition??win.webkitSpeechRecognition;
    if(!Ctor){setError("Voice input is unavailable in this browser. Type your question in Chat.");return;}
    const id=revision.current, r=new Ctor(); recognition.current=r;
    r.lang=language==="rw"?"rw-RW":"en-US";r.interimResults=true;r.continuous=false;
    r.onresult=e=>{
      const parts=Array.from(e.results);
      const transcript=parts.map(p=>p[0].transcript).join(" ").trim();setHeard(transcript);
      if(transcript&&parts.every(p=>p.isFinal)){stop();onText(transcript);}
    };
    r.onend=()=>{if(id===revision.current)stop();};
    r.onerror=e=>{if(id===revision.current){stop();setError(e.error==="not-allowed"?"Microphone access was denied. Allow it in your browser, or type in Chat.":"Voice input ended. Try again or type in Chat.");}};
    try{r.start();setState("listening");}catch{stop();setError("The microphone could not start.");return;}
    try{
      const mic=await navigator.mediaDevices.getUserMedia({audio:true});
      if(id!==revision.current){mic.getTracks().forEach(t=>t.stop());return;}
      stream.current=mic;const audio=new AudioContext();context.current=audio;
      const analyser=audio.createAnalyser();analyser.fftSize=512;audio.createMediaStreamSource(mic).connect(analyser);
      const data=new Uint8Array(analyser.fftSize);
      function measure(){analyser.getByteTimeDomainData(data);let sum=0;for(const n of data)sum+=((n-128)/128)**2;
        setLevel(Math.min(1,Math.sqrt(sum/data.length)*5));frame.current=requestAnimationFrame(measure);}
      measure();
    }catch{/* Speech recognition may have exclusive use of the microphone. */}
  }
  function speak(message:string,language:string){
    stop();setError("");
    if(!window.speechSynthesis){setError("Audio playback is unavailable. Your answer is in Chat.");return;}
    const id=revision.current, u=new SpeechSynthesisUtterance(message);u.lang=language==="rw"?"rw-RW":"en-US";
    u.onstart=()=>{if(id===revision.current)setState("speaking");};
    u.onboundary=()=>{if(id===revision.current)setLevel(.7);};
    u.onend=()=>{if(id===revision.current){setState("idle");setLevel(0);}};
    u.onerror=()=>{if(id===revision.current){setState("idle");setLevel(0);setError("Playback stopped. Read the answer in Chat.");}};
    window.speechSynthesis.speak(u);
  }
  return {state,heard,level,error,stop,listen,speak,setError};
}
