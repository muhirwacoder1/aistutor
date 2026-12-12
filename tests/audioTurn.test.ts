import {expect,it,vi} from "vitest";
import {playVoiceResponse} from "../src/student/audioTurn";
function sse(text:string){
  return new Response(text,{headers:{"content-type":"text/event-stream"}});
}
const chunk=(audio:object)=>"data: "+JSON.stringify({choices:[{delta:{audio}}]})+"\r\n\r\n";
it("plays samples before the stream ends and joins fragmented audio and captions",async()=>{
  let controller!:ReadableStreamDefaultController<Uint8Array>;
  const response=new Response(new ReadableStream({start(c){controller=c;}}),{headers:{"content-type":"text/event-stream"}});
  const bytes:number[]=[],caption=vi.fn(),enc=new TextEncoder();
  const result=playVoiceResponse(response,p=>bytes.push(...p),caption);
  const first=chunk({data:"AQIDB",transcript:"Hel"});
  controller.enqueue(enc.encode(first.slice(0,13)));
  controller.enqueue(enc.encode(first.slice(13)));
  await vi.waitFor(()=>expect(bytes).toEqual([1,2,3]));
  controller.enqueue(enc.encode(chunk({data:"A==",transcript:"lo"})+"data: [DONE]\n\n"));
  controller.close();
  expect(await result).toBe("Hello");
  expect(bytes).toEqual([1,2,3,4]);
  expect(caption).toHaveBeenLastCalledWith("Hello");
});
it("surfaces a failed or incomplete reply",async()=>{
  await expect(playVoiceResponse(sse(chunk({data:"AAA="})),vi.fn(),vi.fn())).rejects.toThrow("finish");
  await expect(playVoiceResponse(Response.json({error:"Balance required"},{status:402}),vi.fn(),vi.fn())).rejects.toThrow("Balance required");
});

it("finishes playback on the provider's terminal event without waiting for an extra round trip",async()=>{
  const terminal='data: '+JSON.stringify({choices:[{finish_reason:"stop",delta:{}}]})+'\n\n';
  expect(await playVoiceResponse(sse(chunk({data:"AAA=",transcript:"Hello."})+terminal),vi.fn(),vi.fn())).toBe("Hello.");
});

it("keeps a text-only provider answer visible when no sound arrives", async()=>{
  const caption=vi.fn(),packet=vi.fn();
  const data=["Two plus ","three is five."].map(content=>"data: "+JSON.stringify({choices:[{delta:{content}}]})+"\n\n").join("");
  await expect(playVoiceResponse(sse(data+"data: [DONE]\n\n"),packet,caption)).rejects.toThrow("without sound");
  expect(packet).not.toHaveBeenCalled();
  expect(caption).toHaveBeenLastCalledWith("Two plus three is five.");
});
