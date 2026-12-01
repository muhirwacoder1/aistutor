export type AnswerMotion="jump"|"nod"|"shake";
export type AnswerCue={turn:number;motion:AnswerMotion};
export const silence=[0,0,0,0,0] as const;

/** An explicit answer can add a gesture. A question containing “yes” or “no” cannot. */
export function answerMotion(answer:string):AnswerMotion{
  const first=answer.trimStart();
  if(/^(yes|yego)(?=[,.!…:]|$)/i.test(first))return "nod";
  if(/^(no|oya)(?=[,.!…:]|$)/i.test(first))return "shake";
  return "jump";
}

export function speechBands(samples:Uint8Array,frequencies:Uint8Array,sampleRate:number,previous:readonly number[]){
  const rms=Math.sqrt(samples.reduce((sum,x)=>sum+((x-128)/128)**2,0)/samples.length);
  const volume=Math.min(1,Math.max(0,(rms-.009)*6));
  const edges=[70,260,600,1250,2400,5500];
  const hzPerBin=sampleRate/(2*frequencies.length);
  return previous.map((value,i)=>{
    const lo=Math.min(frequencies.length-1,Math.floor(edges[i]/hzPerBin));
    const hi=Math.min(frequencies.length,Math.max(lo+1,Math.ceil(edges[i+1]/hzPerBin)));
    let energy=0;
    for(let j=lo;j<hi;j++)energy+=frequencies[j]/255;
    const target=volume*(.25+.75*energy/(hi-lo));
    const smooth=value+(target-value)*(target>value?.75:.38);
    return smooth<.012?0:Math.round(smooth*100)/100;
  });
}
