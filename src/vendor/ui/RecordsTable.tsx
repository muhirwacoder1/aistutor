import {useMemo,useState,type CSSProperties} from "react";
type StudentRow={id:string;name:string;course:string;correct:number;total:number};
type SortKey="name"|"course"|"correct";
const columns=[["name","Student"],["course","Course"],["correct","Correct"]] as const;
function Tag({name}:{name:string}){
  return <span className="records-tag" style={{"--tag-base":"#8265a8"} as CSSProperties}>{name}</span>;
}
export default function RecordsTable({rows}:{rows:StudentRow[]}){
  const [sort,setSort]=useState<{key:SortKey;dir:1|-1}>({key:"name",dir:1});
  const ordered=useMemo(()=>[...rows].sort((a,b)=>{
    const delta=sort.key==="correct"?a.correct/a.total-b.correct/b.total:a[sort.key].localeCompare(b[sort.key]);
    return delta*sort.dir;
  }),[rows,sort]);
  const toggleSort=(key:SortKey)=>setSort(old=>({key,dir:old.key===key&&old.dir===1?-1:1}));
  return <div className="records-scroll"><table className="records-table"><thead><tr>{columns.map(([key,title])=>
    <th key={key} aria-sort={sort.key===key?(sort.dir===1?"ascending":"descending"):"none"}><button onClick={()=>toggleSort(key)}>{title} {sort.key===key?(sort.dir===1?"↑":"↓"):"↕"}</button></th>)}<th>Observation</th></tr></thead>
    <tbody>{ordered.map(row=><tr key={row.id}><td className="records-cell"><span className="records-company-mark">{row.name.slice(0,1).toUpperCase()}</span>{row.name}</td><td><Tag name={row.course}/></td><td>{row.correct} / {row.total}</td><td>{row.correct===row.total?"Answered each exercise correctly":row.correct===0?"Needs practice on these exercises":"Some exercises need review"}</td></tr>)}</tbody></table></div>;
}
