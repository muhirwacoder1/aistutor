import type {Language} from "../model";

let worker:Worker|undefined,sequence=0;
const pending=new Map<number,{resolve:(text:string)=>void;reject:(error:Error)=>void;progress?:(message:string)=>void;timer:ReturnType<typeof setTimeout>}>();
function speechWorker(){
  if(worker)return worker;
  worker=new Worker(new URL("./transcription.worker.ts",import.meta.url),{type:"module"});
  worker.onmessage=({data}:{data:{id:number;text?:string;error?:string;progress?:string}})=>{
    const job=pending.get(data.id);if(!job)return;
    if(data.progress){job.progress?.(data.progress);return;}
    clearTimeout(job.timer);pending.delete(data.id);
    if(data.error||!data.text)job.reject(Error(data.error||"No speech found."));
    else job.resolve(data.text.slice(0,500));
  };
  worker.onerror=()=>{
    for(const job of pending.values()){clearTimeout(job.timer);job.reject(Error("Speech recognition could not start. Reload the preview and try again."));}
    pending.clear();worker?.terminate();worker=undefined;
  };
  return worker;
}
export async function browserTranscribe(audio:string,language:Language,progress?:(message:string)=>void):Promise<string>{
  const bytes=Uint8Array.from(atob(audio),char=>char.charCodeAt(0)),view=new DataView(bytes.buffer);
  if(bytes.length<44||view.getUint32(24,true)!==16000)throw Error("Invalid microphone recording.");
  const samples=new Float32Array((bytes.length-44)/2);
  for(let i=0;i<samples.length;i++)samples[i]=view.getInt16(44+i*2,true)/32768;
  const instance=speechWorker(),id=++sequence;
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{pending.delete(id);reject(Error("The speech model download timed out. Check your connection and try again."));},240000);
    pending.set(id,{resolve,reject,progress,timer});
    instance.postMessage({id,samples,language},[samples.buffer]);
  });
}
