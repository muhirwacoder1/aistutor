import {useLayoutEffect,useRef,useState,type ReactNode} from "react";
import {createPortal} from "react-dom";
import {DistortionWave,type DistortionWaveHandle} from "distortion-waves";

export const modes=["Talk","Chat","Canvas","Quizzes"] as const;
export type Mode=typeof modes[number];
type Props={mode:Mode;source:React.RefObject<HTMLElement|null>;nav:ReactNode;render:(name:Mode)=>ReactNode};
const timing={anticipation:.10,travel:.67,linger:.02,amplitude:17,aberration:2,particleCount:20};

/** Keep each screen mounted as the wave changes which two screens occupy its layers. */
export function Stage({mode,source,nav,render}:Props){
  const [hosts]=useState(()=>Object.fromEntries(modes.map(name=>[name,document.createElement("div")])) as Record<Mode,HTMLDivElement>);
  const parking=useRef<HTMLDivElement>(null),front=useRef<HTMLDivElement>(null),back=useRef<HTMLDivElement>(null);
  const wave=useRef<DistortionWaveHandle>(null),previous=useRef(mode);
  useLayoutEffect(()=>{
    const from=previous.current;
    function mount(layer:HTMLElement,screen:Mode){const host=hosts[screen];if(layer.firstChild!==host)layer.replaceChildren(host);}
    for(const name of modes){
      hosts[name].className="screen-host";
      if(name!==from&&name!==mode)parking.current!.appendChild(hosts[name]);
    }
    mount(front.current!,from);
    if(mode===from)return;
    mount(back.current!,mode);
    previous.current=mode;
    const engine=wave.current!;
    engine.reset();
    let current=true,ran=false;
    function start(){if(current&&!ran){ran=true;engine.play({source:source.current??undefined});}}
    // Large drawings can take longer to rasterize. Keep navigation responsive.
    const deadline=window.setTimeout(start,150);
    void engine.prepare().then(start,start);
    return ()=>{current=false;clearTimeout(deadline);};
  },[mode,hosts,source]);
  return <><div hidden ref={parking}/><DistortionWave ref={wave} className="study-wave" type="vertical" source={source} palette="colorful" waveStyle={timing} live={true} reducedMotion="system" resolution={1} overlay={nav} revealedContent={<div className="wave-screen" ref={back}/>}>
    <div className="wave-screen" ref={front}/></DistortionWave>
    {modes.map(name=>createPortal(render(name),hosts[name],name))}</>;
}
