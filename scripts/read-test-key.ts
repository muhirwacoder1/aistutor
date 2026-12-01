import {createInterface} from "node:readline/promises";
import {Writable} from "node:stream";

export async function readTestKey():Promise<string>{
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

