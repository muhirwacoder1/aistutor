// Convert a browser recording to mono PCM WAV for the transcription model.
export async function recordingWav(recording:Blob,audio:AudioContext):Promise<string>{
  const decoded=await audio.decodeAudioData(await recording.arrayBuffer());
  if(!decoded.length||decoded.duration>46)throw Error("Keep your spoken question under 45 seconds.");
  const renderer=new OfflineAudioContext(1,Math.ceil(decoded.duration*16000),16000);
  const source=renderer.createBufferSource();source.buffer=decoded;source.connect(renderer.destination);source.start();
  const samples=(await renderer.startRendering()).getChannelData(0);
  const bytes=pcmWav(samples,16000);
  let text="";
  for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(text);
}
export function pcmWav(samples:Float32Array,rate:number):Uint8Array{
  const bytes=wavBuffer(samples.length,rate),view=new DataView(bytes.buffer);
  samples.forEach((sample,i)=>view.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,sample))*(sample<0?32768:32767)),true));
  return bytes;
}

export function wavBuffer(size:number,rate:number){
  const bytes=new Uint8Array(44+size*2),view=new DataView(bytes.buffer);
  const word=(offset:number,text:string)=>{for(let i=0;i<text.length;i++)bytes[offset+i]=text.charCodeAt(i);};
  word(0,"RIFF");view.setUint32(4,bytes.length-8,true);word(8,"WAVE");word(12,"fmt ");
  view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);
  view.setUint32(24,rate,true);view.setUint32(28,rate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);
  word(36,"data");view.setUint32(40,size*2,true);
  return bytes;
}
