import {preview} from "vite";
import {readTestKey} from "./read-test-key.ts";

try{
  process.env.OPENROUTER_API_KEY=await readTestKey();
  const server=await preview({preview:{host:"127.0.0.1",port:4281,strictPort:true}});
  server.printUrls();
}catch{
  console.error("The voice preview could not start. Check that port 4281 is available.");
  process.exitCode=1;
}
