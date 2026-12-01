import {Assignments} from "./Assignments";
import type {Workspace} from "../model";
import {useState} from "react";
import {X, ArrowLeft, ArrowRight, RotateCcw} from "lucide-react";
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
  const [paused,setPaused]=useState(false);
  return <section className="quiz-page practice-studio">
    <header className="practice-header"><h1>Quizzes</h1><label>Practice topic <select value={topic} onChange={e=>{reset(e.target.value as Topic);setPaused(false);}}>{Object.keys(sets).map(t=><option key={t}>{t}</option>)}</select></label></header>
    <Assignments w={workspace}/>
    <div className="practice-stack"><div className="practice-sheet">
      {paused?<><span className="practice-kicker">Practice paused</span><h2>{topic}</h2><p>Question {index+1} of {items.length}</p><footer><button className="next-step" onClick={()=>setPaused(false)}>Resume practice <ArrowRight size={16}/></button></footer></>:
       done?<><span className="practice-kicker">{topic} · Results</span><h2>{answers.filter((n,i)=>n===correct(i)).length} of {items.length} correct</h2><p>You’ve finished this practice set.</p><footer><button className="next-step" onClick={()=>reset(topic)}><RotateCcw size={16}/>Practise again</button></footer></>:<>
        <div className="practice-tools"><div className="practice-progress" role="progressbar" aria-label="Question progress" aria-valuemin={1} aria-valuemax={items.length} aria-valuenow={index+1}>{items.map((_,i)=><span key={i} data-step={i<index?"complete":i===index?"current":"future"}/>)}</div><button className="pause-practice" aria-label="Pause practice" onClick={()=>setPaused(true)}><X size={15}/></button></div>
        <span className="practice-kicker">Question {String(index+1).padStart(2,"0")} <span>/ {String(items.length).padStart(2,"0")}</span></span>
        <h2>{q[0]}</h2>
        <fieldset className="practice-options"><legend>Select one answer</legend>
          {[0,1,2].map(i=><label key={i} className={choice===undefined?"":i===correct(index)?"correct":i===choice?"incorrect":""}>
            <input type="radio" name={'practice-'+topic+'-'+index} checked={choice===i} disabled={choice!==undefined} onChange={()=>setAnswers(old=>{const next=[...old];next[index]=i;return next;})}/>
            <span>{q[1+(i-correct(index)+3)%3]}</span></label>)}
        </fieldset>
        {choice!==undefined&&<p className="practice-feedback" role="status"><strong>{choice===correct(index)?"Correct. ":"Try this idea. "}</strong>{q[4]}</p>}
        <footer><button className="prev-step" disabled={!index} onClick={()=>setIndex(index-1)}><ArrowLeft size={15}/>Back</button>
        <button className="next-step" disabled={choice===undefined} onClick={()=>index===items.length-1?setDone(true):setIndex(index+1)}>{index===items.length-1?"See result":"Next"}<ArrowRight size={16}/></button></footer>
      </>}
    </div></div>
  </section>;
}
