import {useEffect,useRef,useState,type PointerEvent} from "react";
import {Hand,Pencil,Undo2,Redo2,Minus,Plus,ScanLine} from "lucide-react";

type Point={x:number;y:number};
type Stroke=Point[];
function paint(ctx:CanvasRenderingContext2D,strokes:Stroke[]){
  ctx.lineWidth=3;ctx.lineCap="round";ctx.lineJoin="round";ctx.strokeStyle="#262139";ctx.fillStyle="#262139";
  for(const points of strokes){
    const first=points[0];if(!first)continue;
    if(points.length===1){ctx.beginPath();ctx.arc(first.x,first.y,1.5,0,2*Math.PI);ctx.fill();continue;}
    ctx.beginPath();ctx.moveTo(first.x,first.y);for(const p of points.slice(1))ctx.lineTo(p.x,p.y);ctx.stroke();
  }
}
function snapshot(strokes:Stroke[]){
  const pts=strokes.flat();let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  for(const p of pts){left=Math.min(left,p.x);top=Math.min(top,p.y);right=Math.max(right,p.x);bottom=Math.max(bottom,p.y);}
  const w=right-left+36,h=bottom-top+36,s=Math.min(2,1200/Math.max(w,h));
  const c=document.createElement("canvas");c.width=Math.max(1,Math.ceil(w*s));c.height=Math.max(1,Math.ceil(h*s));
  const ctx=c.getContext("2d")!;ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);ctx.scale(s,s);ctx.translate(18-left,18-top);paint(ctx,strokes);
  return c.toDataURL("image/png").split(",")[1];
}
export function Board({read,ask,busy}:{read?:(image:string)=>Promise<string>;ask:(q:string)=>void;busy:boolean}){
  const canvas=useRef<HTMLCanvasElement>(null),active=useRef<number|null>(null),last=useRef<Point>({x:0,y:0});
  const [lines,setLines]=useState<Stroke[]>([]),[redo,setRedo]=useState<Stroke[]>([]),[tool,setTool]=useState("pen");
  const [zoom,setZoom]=useState(1),[pan,setPan]=useState<Point>({x:0,y:0}),[reading,setReading]=useState(false);
  const [question,setQuestion]=useState(""),[notice,setNotice]=useState(""),[confirm,setConfirm]=useState(false);
  useEffect(()=>{
    const c=canvas.current!;function draw(){const r=c.getBoundingClientRect(),d=Math.min(devicePixelRatio,2);
      c.width=Math.max(1,Math.round(r.width*d));c.height=Math.max(1,Math.round(r.height*d));
      const ctx=c.getContext("2d")!;ctx.scale(d,d);ctx.translate(pan.x,pan.y);ctx.scale(zoom,zoom);paint(ctx,lines);}
    draw();const ro=new ResizeObserver(draw);ro.observe(c);return ()=>ro.disconnect();
  },[lines,pan,zoom]);
  function local(e:PointerEvent<HTMLCanvasElement>){const r=e.currentTarget.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};}
  function world(p:Point){return {x:(p.x-pan.x)/zoom,y:(p.y-pan.y)/zoom};}
  function down(e:PointerEvent<HTMLCanvasElement>){if(active.current!==null||reading||e.button!==0)return;
    active.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);const p=local(e);last.current=p;
    if(tool==="pen"){setRedo([]);setLines(rows=>[...rows,[world(p)]]);setConfirm(false);}}
  function move(e:PointerEvent<HTMLCanvasElement>){if(active.current!==e.pointerId)return;const p=local(e);
    if(tool==="pen"){const point=world(p);setLines(rows=>[...rows.slice(0,-1),[...rows[rows.length-1],point]]);}
    else{const dx=p.x-last.current.x,dy=p.y-last.current.y;setPan(old=>({x:old.x+dx,y:old.y+dy}));}last.current=p;}
  async function decode(){
    setReading(true);setConfirm(true);setQuestion("");setNotice("");
    try{if(read)setQuestion(await read(snapshot(lines)));else setNotice("Enter the question from your drawing. Automatic reading is available in a connected student workspace.");}
    catch{setNotice("The drawing could not be read. Edit your question below or try again.");}finally{setReading(false);}
  }
  return <section className="board-page"><div className="section-title"><h1>Canvas</h1><button className="primary" disabled={!lines.length||reading||busy} onClick={decode}><ScanLine size={17}/>{reading?"Reading…":"Read my drawing"}</button></div>
    <div className="board"><canvas aria-label="Drawing canvas" style={{cursor:tool==="pen"?"crosshair":"grab"}} ref={canvas} onPointerDown={down} onPointerMove={move} onPointerUp={()=>active.current=null} onLostPointerCapture={()=>active.current=null}/>
    {!lines.length&&<span className="board-hint">Write a question or sketch a problem.</span>}
    <div className="tools">{[["pen",Pencil],["pan",Hand]].map(([k,I])=>{const Icon=I as typeof Pencil;return <button key={String(k)} aria-label={String(k)} aria-pressed={tool===k} onClick={()=>setTool(String(k))}><Icon size={19}/></button>;})}
    <button aria-label="Undo stroke" disabled={!lines.length||reading} onClick={()=>{setRedo([...redo,lines[lines.length-1]]);setLines(lines.slice(0,-1));setConfirm(false);}}><Undo2/></button>
    <button aria-label="Redo stroke" disabled={!redo.length||reading} onClick={()=>{setLines([...lines,redo[redo.length-1]]);setRedo(redo.slice(0,-1));setConfirm(false);}}><Redo2/></button>
    <button aria-label="Zoom out" disabled={zoom<=.5} onClick={()=>setZoom(zoom-.25)}><Minus/></button><output>{zoom*100}%</output><button aria-label="Zoom in" disabled={zoom>=3} onClick={()=>setZoom(zoom+.25)}><Plus/></button></div></div>
    {confirm&&<div className="read-sheet" aria-live="polite"><strong>{reading?"Reading your handwriting…":"Check your question"}</strong>{notice&&<p>{notice}</p>}{!reading&&<form onSubmit={e=>{e.preventDefault();if(question.trim())ask(question);}}><input aria-label="Question from drawing" maxLength={500} value={question} onChange={e=>setQuestion(e.target.value)}/><button className="primary" disabled={!question.trim()||busy}>Ask tutor</button></form>}</div>}
  </section>;
}
