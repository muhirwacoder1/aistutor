// A live smoke test with public, synthetic lesson material. Run with Node 22.18+.
import {readTestKey} from "./read-test-key.ts";
import {testAnswer,testSpeech,testModels} from "../services/models/openrouter.ts";
import {examples} from "../packages/protocol/sample.ts";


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
