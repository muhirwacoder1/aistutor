import type {Plugin} from "vite";
import type {IncomingMessage,ServerResponse} from "node:http";
import {testAnswer,testDrawing,testSpeech} from "../services/models/openrouter.ts";
import {examples} from "../packages/protocol/sample.ts";
import {turnInput} from "../packages/protocol/index.ts";
import {z} from "zod";

const file=z.object({name:z.string().min(1).max(110),page:z.number().int().min(1).max(80),text:z.string().min(1).max(8000)});
export function trialPreview():Plugin{
  async function route(req:IncomingMessage,res:ServerResponse,next:()=>void){
    if(!req.url?.startsWith("/_tr_trial/"))return next();
    res.setHeader("Cache-Control","no-store");
    const enabled=Boolean(process.env.OPENROUTER_API_KEY);
    if(req.url==="/_tr_trial/status"&&req.method==="GET"){
      res.setHeader("Content-Type","application/json");
      res.end(JSON.stringify({enabled}));return;
    }
    const expected="http://"+req.headers.host;
    if(!enabled||req.method!=="POST"||req.headers.origin!==expected||!/^127\.0\.0\.1:\d+$/.test(req.headers.host??"")){
      res.statusCode=403;res.end("Trial unavailable.");return;
    }
    try{
      let size=0,body="";
      for await(const chunk of req){size+=chunk.length;if(size>1_250_000)throw Error("Input too large.");body+=chunk.toString();}
      const data=JSON.parse(body);
      if(req.url==="/_tr_trial/speech"){
        const {text}=z.object({text:z.string().trim().min(1).max(3000)}).parse(data);
        const audio=await testSpeech(text);
        res.setHeader("Content-Type","application/octet-stream");res.end(Buffer.from(audio));return;
      }
      if(req.url==="/_tr_trial/answer"){
        const input=turnInput.parse(data);
        const pages=data.file?[{id:"attachment",...file.parse(data.file)}].map(p=>({id:p.id,title:p.name,page:p.page,excerpt:p.text})):
          examples.map(p=>({...p,id:p.fixtureId}));
        const {answer}=await testAnswer(input,pages);
        res.setHeader("Content-Type","application/json");res.end(JSON.stringify(answer));return;
      }
      if(req.url==="/_tr_trial/drawing"){
        const {image}=z.object({image:z.string().max(1_200_000).regex(/^iVBORw0KGgo[A-Za-z0-9+/]+=*$/)}).parse(data);
        res.setHeader("Content-Type","application/json");res.end(JSON.stringify({text:await testDrawing(image)}));return;
      }
      res.statusCode=404;res.end("Unknown trial route.");
    }catch(error){
      const message=error instanceof Error?error.message:"Trial request failed.";
      res.statusCode=502;res.setHeader("Content-Type","application/json");
      res.end(JSON.stringify({error:message.replaceAll(process.env.OPENROUTER_API_KEY??"__absent__","[hidden]").slice(0,250)}));
    }
  }
  return {name:"tr-preview-trial",configureServer(server){server.middlewares.use(route);},configurePreviewServer(server){server.middlewares.use(route);}};
}
