import {useId,useState} from "react";
export function Osmosis(){
  const id=useId(),[salt,setSalt]=useState(3),[guess,setGuess]=useState<number|null>(null);
  const direction=Math.sign(salt-3);
  return <section className="osmosis"><strong>Where will the water go?</strong><p>Only water can cross the membrane in the middle. Both sides start with the same amount of water.</p>
    <div className="tanks"><div>Left<br/>3 salt particles</div><div>Right<br/>{salt} salt particles</div></div>
    <label htmlFor={id}>Salt particles on the right</label><input id={id} type="range" min="0" max="6" value={salt} onChange={e=>{setSalt(Number(e.target.value));setGuess(null);}}/>
    <p>Predict the net movement of water.</p><div className="choices">{["To the left","Balanced","To the right"].map((label,i)=><button key={label} aria-pressed={guess===i-1} onClick={()=>setGuess(i-1)}>{label}</button>)}</div>
    {guess!==null&&<p role="status"><strong>{guess===direction?"Correct. ":"Look again. "}</strong>{direction===0?"Water crosses both ways at the same average rate.":"More water moves toward the side with more dissolved salt."}</p>}
  </section>;
}
