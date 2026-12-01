import {Assignments} from "./Assignments";
import type {Workspace} from "../model";
import {useState} from "react";
import {Check, RotateCcw} from "lucide-react";
const sets={
  Fractions:[
    ["Which fraction equals one half?","2/4","1/4","3/4","Two of four equal pieces cover the same amount as one of two."],
    ["A mango is cut into eight equal slices. You eat two. What fraction did you eat?","2/8","8/2","2/6","The bottom number counts all eight slices. The top counts the two you ate."],
    ["Which fraction is largest?","3/4","1/4","2/4","When the pieces are the same size, three pieces cover more than two or one."]
  ],
  Osmosis:[
    ["What moves across a membrane during osmosis?","Water","Sand","The whole cell","Water moves across a membrane that lets some substances pass."],
    ["Which side draws more water if only water can cross?","The side with more dissolved salt","The side with less dissolved salt","Neither side ever does","Water tends to move toward the side with more dissolved particles."],
    ["What happens to a raisin soaking in plain water?","It swells","It immediately freezes","It becomes hollow","Water moves into the raisin, so it swells."]
  ]
};
type Topic=keyof typeof sets;
export function Quiz({workspace}:{workspace:Workspace}){
  const [topic,setTopic]=useState<Topic>("Fractions"),[index,setIndex]=useState(0),[answers,setAnswers]=useState<number[]>([]),[attempt,setAttempt]=useState(0);
  const [done,setDone]=useState(false);const items=sets[topic],q=items[index],choice=answers[index];
  function reset(t:Topic){setTopic(t);setAnswers([]);setIndex(0);setDone(false);setAttempt(n=>n+1);}
  const correct=(i:number)=>(i+attempt+1)%3;
  return <section className="quiz-page"><div className="section-title"><h1>Quizzes</h1><select aria-label="Practice topic" value={topic} onChange={e=>reset(e.target.value as Topic)}>{Object.keys(sets).map(t=><option key={t}>{t}</option>)}</select></div>
    <Assignments w={workspace}/><div className="quiz-card"><span className="eyebrow">{topic} practice</span>{done?<><h2>{answers.filter((n,i)=>n===correct(i)).length} of {items.length} correct</h2><p>Revisit the questions to practise this topic again.</p><button className="primary" onClick={()=>reset(topic)}><RotateCcw size={16}/>Practise again</button></>:<>
      <div className="steps" aria-label={`Question ${index+1} of ${items.length}`}>{items.map((_,i)=><i key={i} className={i<=index?"on":""}/>)}</div><small>Question {index+1} of {items.length}</small><h2>{q[0]}</h2>
      <div className="choices">{[0,1,2].map(i=><button key={i} aria-pressed={choice===i} className={choice!==undefined&&i===correct(index)?"right":choice===i?"wrong":""} disabled={choice!==undefined} onClick={()=>setAnswers([...answers,i])}>{q[1+(i-correct(index)+3)%3]}{choice!==undefined&&i===correct(index)&&<Check size={16}/>}</button>)}</div>
      {choice!==undefined&&<div aria-live="polite"><p><strong>{choice===correct(index)?"Correct. ":"Try this idea. "}</strong>{q[4]}</p><button className="primary" onClick={()=>index===items.length-1?setDone(true):setIndex(index+1)}>{index===items.length-1?"See result":"Next question"}</button></div>}</>}</div></section>;
}
