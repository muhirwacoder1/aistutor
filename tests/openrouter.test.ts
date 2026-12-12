import {afterEach,expect,it,vi} from "vitest";
import {testAnswer,testDrawing,testSpeech} from "../services/models/openrouter";

afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
it("uses only the vision model for drawing transcription",async()=>{
  vi.stubEnv("OPENROUTER_API_KEY","fixture");
  const request=vi.fn(async (_:string,options:RequestInit)=>{
    const payload=JSON.parse(String(options.body));
    expect(payload.model).toBe("nvidia/nemotron-3.5-super-vl:free");
    expect(payload.messages[1].content[0].image_url.url).toBe("data:image/png;base64,iVBOR");
    return Response.json({choices:[{message:{content:"12 + 4"}}]});
  });
  vi.stubGlobal("fetch",request);
  expect(await testDrawing("iVBOR")).toBe("12 + 4");
});
it("surfaces a free provider rate limit without a paid retry",async()=>{
  vi.stubEnv("OPENROUTER_API_KEY","fixture");const fetcher=vi.fn(async()=>new Response("quota",{status:429}));
  vi.stubGlobal("fetch",fetcher);
  await expect(testSpeech("hello")).rejects.toThrow("HTTP 429");expect(fetcher).toHaveBeenCalledTimes(1);
});
it("rejects unsupported citations before returning a tutoring answer",async()=>{
  vi.stubEnv("OPENROUTER_API_KEY","fixture");
  vi.stubGlobal("fetch",async(url:string)=>Response.json(url.endsWith("/decisions")?{answers:{intent:{type:"choice",choice:"explain"}}}:url.endsWith("/embeddings")?{data:[{index:0,embedding:[1]}]}:{choices:[{message:{content:JSON.stringify({parts:[{answer:"Made up",page:0,quote:"not in the lesson"}]})}}]}));
  await expect(testAnswer({text:"What are halves?",language:"en"},[{id:"one",title:"Fractions",page:1,excerpt:"Halves divide a whole into two equal parts."}])).rejects.toThrow("Unverified lesson citation.");
});

it.each([{pages:[]},{pages:[{id:"one",title:"Fractions",page:1,excerpt:"Halves are equal parts."}]}])(
  "answers science questions from knowledge without attributing them to an unrelated lesson",
  async({pages})=>{
    vi.stubEnv("OPENROUTER_API_KEY","fixture");
    const answer="Evaporation is the change from liquid water to water vapour.";
    vi.stubGlobal("fetch",async(url:string,init:RequestInit)=>{
      if(url.endsWith("/decisions"))return Response.json({answers:{intent:{type:"choice",choice:"explain"}}});
      const call=JSON.parse(String(init.body));
      expect(call.messages[0].content).toContain("Teach any academic subject");
      expect(call.messages[0].content).toContain("unrelated requests");
      expect(call.tools[0].type).toBe("openrouter:web_search");
      return Response.json({choices:[{message:{content:JSON.stringify({parts:[{answer,page:null,quote:""}]})}}]});
    });
    const result=await testAnswer({text:"What is evaporation?",language:"en"},pages);
    expect(result).toEqual({answer:{text:answer,source:null,visual:null},evidence:[]});
  },
);
it("keeps verified web references separate from lesson citations",async()=>{
  vi.stubEnv("OPENROUTER_API_KEY","fixture");
  vi.stubGlobal("fetch",async(url:string)=>Response.json(url.endsWith("/decisions")?
    {answers:{intent:{type:"choice",choice:"explain"}}}:
    {choices:[{message:{content:JSON.stringify({parts:[{answer:"Here is the current mission update.",page:null,quote:""}]}),
      annotations:[{type:"url_citation",url_citation:{title:"NASA",url:"https://www.nasa.gov/"}},{type:"url_citation",url_citation:{title:"bad",url:"javascript:alert(1)"}}]}}]}));
  const result=await testAnswer({text:"Find a source for this month's space mission update.",language:"en"},[]);
  expect(result.answer.webSources).toEqual([{title:"NASA",url:"https://www.nasa.gov/"}]);
  expect(result.answer.source).toBeNull();
});

it("continues from knowledge when the provider rejects search with streamed audio",async()=>{
  const {voiceTurn}=await import("../services/models/voiceTurn");
  vi.stubEnv("OPENROUTER_API_KEY","fixture");
  const calls:Record<string,any>[]=[];
  vi.stubGlobal("fetch",async(_url:string,init:RequestInit)=>{
    const payload=JSON.parse(String(init.body));
    calls.push(payload);
    return payload.tools?Response.json({error:"tools unsupported with audio"},{status:400}):new Response("data: [DONE]\n\n");
  });
  await voiceTurn({language:"en",history:[],grade:"P4",course:"Mathematics",audio:"UklGRg=="},[],new AbortController().signal);
  expect(calls).toHaveLength(2);
  expect(calls[1].messages[0].content).toContain("Web search is unavailable");
  expect(calls[1].model).toBe("openai/gpt-audio-mini");
  expect(calls[1].tools).toBeUndefined();
  expect(calls[1].audio.voice).toBe("coral");
  await voiceTurn({voice:"sage",language:"en",history:[],grade:"P4",course:"Mathematics",audio:"UklGRg=="},[],new AbortController().signal);
  expect(calls).toHaveLength(3);
  expect(calls[2].audio.voice).toBe("sage");
  expect(calls[2].tools).toBeUndefined();
});

it("greets in the selected Audio Mini voice without uploading a fake recording",async()=>{
 const {voiceTurn,voiceInput}=await import("../services/models/voiceTurn");
 vi.stubEnv("OPENROUTER_API_KEY","fixture");
 vi.stubGlobal("fetch",async(_url:string,init:RequestInit)=>{
   const payload=JSON.parse(String(init.body));
   expect(payload.audio.voice).toBe("ash");
   expect(payload.tools).toBeUndefined();
   expect(payload.messages.at(-1).content).toEqual([{type:"text",text:expect.stringContaining("Alex")}]);
   return new Response("data: [DONE]\n\n");
 });
 await voiceTurn(voiceInput.parse({greeting:true,firstName:"Alex",voice:"ash",language:"en",history:[],grade:"P4",course:"Mathematics"}),[],new AbortController().signal);
});

it("negotiates continuous speech and interruption with a server-only key",async()=>{
 const {openCall}=await import("../services/models/voiceTurn");
 vi.stubEnv("OPENAI_REALTIME_API_KEY","fixture");
 vi.stubGlobal("fetch",async(_url:string,init:RequestInit)=>{
  const form=init.body as FormData;
  const session=JSON.parse(String(form.get("session")));
  expect(session.audio.input.turn_detection.interrupt_response).toBe(true);
  expect(session.audio.output.voice).toBe("sage");
  expect(session.instructions).toContain("Equivalent fractions");
  expect(form.get("sdp")).toBe("v=0 offer");
  return new Response("v=0 answer");
 });
 expect(await openCall({sdp:"v=0 offer",voice:"sage",language:"en",history:[],grade:"P4",course:"Mathematics"},[{title:"Equivalent fractions",page:1,excerpt:"Example"}],new AbortController().signal)).toBe("v=0 answer");
});
