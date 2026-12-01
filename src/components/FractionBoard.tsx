import { useState } from "react";
import { Minus, Plus } from "lucide-react";

export function FractionBoard({ interactive = false }: { interactive?: boolean }) {
  const [parts, setParts] = useState(4);
  const [filled, setFilled] = useState(2);
  return <figure className={"fraction-board" + (interactive ? " interactive" : "")}>
    <div className="sheet-back" aria-hidden="true"></div>
    <div className="fraction-sheet">
      <div className="sheet-heading"><span>FRACTION STUDY</span><span>FIG. 01</span></div>
      <div className="pie-pair" role="img" aria-label={`One half compared with ${filled} of ${parts} equal parts`}>
        <div><div className="pie half"></div><b>½</b></div>
        <i>{filled * 2 === parts ? "=" : filled * 2 < parts ? ">" : "<"}</i>
        <div><div className="pie split" style={{backgroundImage: `repeating-conic-gradient(from 0deg, #423a2b 0deg 1.5deg, transparent 1.6deg ${360 / parts}deg),conic-gradient(#e8a63d 0deg ${360 * filled / parts}deg,#f8f2de 0)`}}></div><b>{filled}⁄{parts}</b></div>
      </div>
      <div className="sheet-rule"></div>
    </div>
    {interactive && <figcaption><span>Shaded parts</span><button aria-label="Shade one fewer part" disabled={!filled} onClick={() => setFilled(filled - 1)}><Minus size={15}/></button><strong>{filled}</strong><button aria-label="Shade one more part" disabled={filled === parts} onClick={() => setFilled(filled + 1)}><Plus size={15}/></button><label>Total <select value={parts} onChange={e => {const n = Number(e.target.value); setParts(n); setFilled(Math.min(filled,n));}}>{[2,3,4,6,8].map(n => <option key={n}>{n}</option>)}</select></label></figcaption>}
  </figure>;
}
