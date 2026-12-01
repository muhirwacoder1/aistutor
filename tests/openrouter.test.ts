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
