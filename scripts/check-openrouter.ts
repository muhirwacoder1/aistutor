// A live smoke test with public, synthetic lesson material. Run with Node 22.18+.
import {createInterface} from "node:readline/promises";
import {Writable} from "node:stream";
import {testAnswer,testSpeech,testModels} from "../services/models/openrouter.ts";
import {examples} from "../packages/protocol/sample.ts";

async function readTestKey():Promise<string>{
  if(process.env.OPENROUTER_API_KEY?.trim())return process.env.OPENROUTER_API_KEY.trim();
  if(!process.stdin.isTTY||!process.stderr.isTTY)throw Error("Open Terminal to enter your OpenRouter key privately.");
  const muted=new Writable({write(_chunk,_encoding,done){done();}});
  const reader=createInterface({input:process.stdin,output:muted,terminal:true,historySize:0});
  const cancel=new AbortController();
  reader.once("SIGINT",()=>cancel.abort());
  reader.once("close",()=>cancel.abort());
  try{
    process.stderr.write("OpenRouter key (hidden): ");
    const key=(await reader.question("",{signal:cancel.signal})).trim();
    if(!key)throw Error("No key entered.");
    return key;
  }finally{
    reader.close();
    process.stderr.write("\n");
  }
}

try{
  process.env.OPENROUTER_API_KEY=await readTestKey();
  const pages=examples.map(p=>({...p,id:p.fixtureId}));
  const result=await testAnswer({language:"en",text:"Why are two quarters and one half equivalent? How can I show one half on a number line?"},pages);
  if(!result.evidence.length||!result.answer.text.includes("\n\n2. "))throw Error("The tutor did not return a grounded, two-part answer.");
  console.log("Decider, embedding retrieval and tutoring succeeded.\n"+result.answer.text+"\n"+result.answer.source);
  const pcm=await testSpeech("Which two pieces represent one half?");
  console.log(testModels.voice+" returned "+(pcm.byteLength/88200).toFixed(2)+" seconds of audio.");
}catch(err){
  const key=process.env.OPENROUTER_API_KEY;
  const message=err instanceof Error?err.message:"Model check failed.";
  console.error(key?message.replaceAll(key,"[hidden]"):message);
  process.exitCode=1;
}
