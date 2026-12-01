import {readLessonPdf} from "../pdf";
import {curriculumTerms, questionTerms} from "../../packages/protocol/terms";
import type {Language,TurnOutput} from "../model";

export type Passage={name:string;page:number;text:string};
export function validateFile(file:File){
  if(!/\.(pdf|txt|md|jpe?g|png|webp)$/i.test(file.name))throw Error("Choose a PDF, text file, Markdown file, or JPG, PNG or WebP image.");
  if(!file.size||file.size>5*1024*1024)throw Error("Choose a nonempty file up to 5 MB.");
}
export async function readAttachment(file:File,question:string):Promise<Passage>{
  validateFile(file);
  let pages:{page:number;text:string}[];
  if(/\.pdf$/i.test(file.name))pages=await readLessonPdf(file,1);
  else {
    const text=/\.(png|jpe?g|webp)$/i.test(file.name)?
      await (await import("./recognize")).recognize(file):await file.text();
    if(!text.trim()||text.includes("\0"))throw Error("No readable text was found. Try a clearer photo or a text file.");
    // Chunk long files so a question can match material beyond the first screen.
    pages=(text.match(/[\s\S]{1,6000}(?:\s|$)|[\s\S]{1,6000}/g)??[text]).map(part=>({page:1,text:part}));
  }
  const keys=new Set(questionTerms(question));
  const score=(s:string)=>curriculumTerms(s).reduce((n,k)=>n+Number(keys.has(k)),0);
  const best=pages.map(p=>({...p,score:score(p.text)})).sort((a,b)=>b.score-a.score)[0];
  return {name:file.name.slice(0,110),page:best.page,text:best.text.trim()};
}
export function fileHint(p:Passage,question:string,language:Language):TurnOutput{
  const keys=new Set(questionTerms(question));
  const sentences=p.text.match(/[^.!?\n]+(?:[.!?]+|$)/g)??[p.text];
  const match=sentences.map(s=>({s,score:curriculumTerms(s).filter(k=>keys.has(k)).length})).sort((a,b)=>b.score-a.score)[0];
  const passage=(match?.s||p.text).trim().slice(0,410);
  const intro={en:"From your file",rw:"Mu nyandiko yawe",both:"From your file · Mu nyandiko yawe"}[language];
  return {text:intro+"\n\n“"+passage+"”",source:p.name+" · p. "+p.page,visual:null};
}
