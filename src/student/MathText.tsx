import katex from "katex";
import "katex/dist/katex.min.css";
export function MathText({text}:{text:string}){
  const tokens=text.split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+\$|\\\([\s\S]+?\\\)|\\\[[\s\S]+?\\\]|\b\d{1,6}\/\d{1,6}\b)/g);
  return <>{tokens.map((token,i)=>{
    if(i%2===0)return <span key={i}>{token}</span>;
    const frac=token.match(/^(\d+)\/(\d+)$/), display=token.startsWith("$$")||token.startsWith("\\[");
    const tex=frac?`\\frac{${frac[1]}}{${frac[2]}}`:display||token.startsWith("\\(")?token.slice(2,-2):token.slice(1,-1);
    return <span key={i} dangerouslySetInnerHTML={{__html:katex.renderToString(tex,{displayMode:display,throwOnError:false,trust:false,output:"htmlAndMathml"})}}/>;
  })}</>;
}
