import { useState, type ReactNode } from "react";
import { examples } from "../packages/protocol/sample";
import { curriculumAnswer } from "../services/models/curriculum";
import { Room } from "./Room";
import type { ReviewItem, Role, Exercise, Mark } from "./model";

export function Sample({ account }: { account?:ReactNode }) {
  const [role,setRole]=useState<Role>("student");
  const [assigned,setAssigned]=useState<(Exercise&{id:string;result?:boolean})[]>([]);
  const [marks,setMarks]=useState<Mark[]>([]);
  const [rows,setRows]=useState<(ReviewItem&{language:"en"|"rw"})[]>(() => examples.map(e=>({...e,id:e.fixtureId,status:"published",language:"en"})));
  return <Room key={role} changeRole={setRole} account={account} workspace={{sample:true, role, assignments:assigned,marks,
    assign:async exercise=>{setAssigned(old=>[{...exercise,id:crypto.randomUUID()},...old]);},
    submit:async(id,choice)=>{const row=assigned.find(r=>r.id===id);if(!row)throw Error("Exercise missing");if(row.result!==undefined)return row.result;
      const correct=choice===row.correct;setAssigned(old=>old.map(r=>r.id===id?{...r,result:correct}:r));setMarks(old=>[{student:"preview",name:"Preview learner",course:"Mathematics",topic:row.title,correct},...old]);return correct;},
    school:"Sample workspace", rows,
    ask: (text,language) => curriculumAnswer({text,language},rows.filter(r=>r.status==="published")),
    review:async row=>setRows(old=>old.map(r=>r.id===row.id?{...r,status:r.status==="pending"?"published":"pending"}:r)),
    add:async batch=>{const key=JSON.stringify(batch);const pages=batch.pages.map(p=>({id:key+p.page,title:batch.title,excerpt:p.text,page:p.page,status:"pending" as const,language:batch.language}));const added=pages.filter(p=>!rows.some(r=>r.id===p.id));setRows(old=>[...added,...old]);return added.length;},
  }}/>;
}
