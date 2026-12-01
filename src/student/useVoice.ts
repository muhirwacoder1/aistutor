import {useEffect,useRef,useState} from "react";
import {silence,speechBands} from "./motion";

interface Recognition {
  lang:string;interimResults:boolean;continuous:boolean;
  onstart:(()=>void)|null;onend:(()=>void)|null;
  onresult:((e:{results:ArrayLike<{isFinal:boolean;0:{transcript:string}}>})=>void)|null;
  onerror:((e:{error:string})=>void)|null;start():void;abort():void;
}
type VoiceWindow=Window&{SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition};
type VoiceState="idle"|"opening"|"listening"|"speaking";

export function useVoice(){
  const [state,setState]=useState<VoiceState>("idle"),[heard,setHeard]=useState(""),[error,setError]=useState("");
  const [levels,setLevels]=useState<readonly number[]>(silence);
  const revision=useRef(0),recognition=useRef<Recognition|null>(null),stream=useRef<MediaStream|null>(null);
  const context=useRef<AudioContext|null>(null),frame=useRef(0),pulseTimer=useRef(0),measuring=useRef(false);
  function quiet(){clearTimeout(pulseTimer.current);setLevels(silence);}
  // Speech synthesis exposes word boundaries, not the output audio stream.
  function wordPulse(chars:number){
    clearTimeout(pulseTimer.current);
    const strength=Math.min(.95,.4+chars*.045);
    setLevels([.28,.73,1,.8,.46].map(n=>n*strength));
    pulseTimer.current=window.setTimeout(()=>setLevels(silence),Math.min(250,70+chars*14));
  }
  function stop(){
    revision.current++;
    const r=recognition.current;recognition.current=null;
    if(r){r.onstart=null;r.onend=null;r.onresult=null;r.onerror=null;r.abort();}
    cancelAnimationFrame(frame.current);measuring.current=false;
    stream.current?.getTracks().forEach(track=>track.stop());stream.current=null;
    if(context.current)void context.current.close().catch(()=>{});context.current=null;
    window.speechSynthesis?.cancel();quiet();setState("idle");setHeard("");
  }
  useEffect(()=>stop,[]);
  async function meter(id:number){
    try{
      const mic=await navigator.mediaDevices.getUserMedia({audio:true});
      if(id!==revision.current){mic.getTracks().forEach(t=>t.stop());return;}
      stream.current=mic;
      const audio=new AudioContext();context.current=audio;
      const analyser=audio.createAnalyser();analyser.fftSize=1024;
      analyser.smoothingTimeConstant=.4;audio.createMediaStreamSource(mic).connect(analyser);
      if(audio.state==="suspended")await audio.resume();
      if(id!==revision.current)return;
      const samples=new Uint8Array(analyser.fftSize),freq=new Uint8Array(analyser.frequencyBinCount);
      let last=-100,previous:readonly number[]=silence;
      function update(now:number){
        if(id!==revision.current)return;
        if(now-last>=45){
          measuring.current=audio.state==="running";last=now;
          analyser.getByteTimeDomainData(samples);analyser.getByteFrequencyData(freq);
          const next=speechBands(samples,freq,audio.sampleRate,previous);
          if(next.some((v,i)=>v!==previous[i])){previous=next;setLevels(next);}
        }
        frame.current=requestAnimationFrame(update);
      }
      frame.current=requestAnimationFrame(update);
    }catch{/* When recognition holds the microphone exclusively, transcript events drive the bars. */}
  }
  function listen(language:string,onText:(text:string)=>void){
    stop();setError("");
    const win=window as VoiceWindow,Ctor=win.SpeechRecognition??win.webkitSpeechRecognition;
    if(!Ctor){setError("Voice input is unavailable in this browser. Open Chat to type your question.");return;}
    const id=revision.current,r=new Ctor();recognition.current=r;
    r.lang=language==="rw"?"rw-RW":"en-US";r.interimResults=true;r.continuous=false;
    r.onstart=()=>{if(id===revision.current){setState("listening");void meter(id);}};
    r.onresult=e=>{
      if(id!==revision.current)return;
      const parts=Array.from(e.results),text=parts.map(p=>p[0].transcript).join(" ").trim();setHeard(text);
      if(!measuring.current&&text)wordPulse(text.split(/\s+/).at(-1)?.length??4);
      if(text&&parts.every(p=>p.isFinal)){stop();onText(text);}
    };
    r.onend=()=>{if(id===revision.current)stop();};
    r.onerror=e=>{if(id===revision.current){stop();setError(e.error==="not-allowed"?"Allow microphone access to talk, or type in Chat.":"Voice input ended. Try again or type in Chat.");}};
    try{setState("opening");r.start();}catch{stop();setError("The microphone could not start.");}
  }
  function speak(message:string,language:string){
    stop();setError("");
    if(!window.speechSynthesis){setError("Audio playback is unavailable. Your answer is in Chat.");return;}
    const id=revision.current,u=new SpeechSynthesisUtterance(message);u.lang=language==="rw"?"rw-RW":"en-US";
    u.onstart=()=>{if(id===revision.current){setState("speaking");wordPulse(4);}};
    u.onboundary=e=>{if(id===revision.current)wordPulse(e.charLength||message.slice(e.charIndex).match(/^\S+/)?.[0].length||4);};
    u.onend=()=>{if(id===revision.current){setState("idle");quiet();}};
    u.onerror=()=>{if(id===revision.current){setState("idle");quiet();setError("Playback stopped. Read the answer in Chat.");}};
    window.speechSynthesis.speak(u);
  }
  return {state,heard,levels,level:Math.max(...levels),error,stop,listen,speak,setError};
}
