import { useId, useState } from "react";
import { ArrowRight, ChevronDown, ImagePlus } from "lucide-react";
import type { Language, Workspace } from "../model";
import { MathText } from "./MathText";

function AreaExample({ rw }: { rw: boolean }) {
  const id = useId().replace(/:/g, "");
  const [end, setEnd] = useState(76);
  const x = (t: number) => 30 + t * 2.7;
  const y = (t: number) => 128 - 0.8 * t - 27 * Math.sin(t / 19);
  const path = (from: number, to: number) =>
    Array.from(
      { length: to - from + 1 },
      (_, i) => (i ? "L" : "M") + x(i + from) + " " + y(i + from),
    ).join(" ");
  return (
    <div className="area-example">
      <strong>
        {rw ? "Ubuso buri munsi y’umurongo" : "Adding up the area"}
      </strong>
      <svg
        role="img"
        aria-label={
          rw
            ? "Ubuso hagati ya t₁ na t₂"
            : "Example of an integral shaded from t₁ to t₂"
        }
        viewBox="0 0 326 187"
      >
        <defs>
          <linearGradient id={id} x2="0" y2="1">
            <stop stopColor="#9977ec" />
            <stop offset="1" stopColor="#d8cbff" />
          </linearGradient>
        </defs>
        {[50, 85, 120].map((h) => (
          <path
            key={h}
            d={`M25 ${h}H306`}
            stroke="#deddea"
            strokeDasharray="4 4"
          />
        ))}
        <path d={path(18, end) + `V151H${x(18)}Z`} fill={`url(#${id})`} />
        <path
          d="M25 16V151H309"
          stroke="#716b83"
          strokeWidth="1.4"
          fill="none"
        />
        <path
          d={path(0, 100)}
          stroke="#553cb8"
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
        />
        {[18, end].map((t, i) => (
          <g key={i}>
            <line
              x1={x(t)}
              x2={x(t)}
              y1={y(t)}
              y2={151}
              stroke="#5639ad"
              strokeDasharray="4 2"
            />
            <circle
              cx={x(t)}
              cy={y(t)}
              r="4.5"
              fill="#553cb8"
              stroke="white"
              strokeWidth="2"
            />
            <text x={x(t)} y={172} textAnchor="middle">
              {i ? "t₂" : "t₁"}
            </text>
          </g>
        ))}
        <text x="35" y="26">
          P(t)
        </text>
        <text x="304" y="172">
          t
        </text>
      </svg>
      <label>
        {rw ? "Hindura t₂" : "Move t₂"}
        <input
          type="range"
          min={30}
          max={100}
          value={end}
          onChange={(e) => setEnd(+e.target.value)}
        />
      </label>
      <p>
        {rw
          ? "Iyo wimuye t₂ iburyo, ubuso busize ibara buriyongera."
          : "Slide the end point to the right. On this example curve, the shaded area grows as you include more time."}
      </p>
    </div>
  );
}

type Picture = { label: string; detail: string };
export function pictureCards(text: string): Picture[] {
  return text
    .split(/\n|→/)
    .map((line) => {
      const [label, ...rest] = line
        .replace(/^\s*(?:[-*]|\d+[.)])\s*/, "")
        .trim()
        .split("|");
      return { label: label.trim(), detail: rest.join(" ").trim() };
    })
    .filter((p) => p.label && p.label.length <= 65)
    .slice(0, 5);
}
export function Illustration({
  text,
  ask,
  language,
  flow,
}: {
  text: string;
  ask?: Workspace["askFile"];
  language: Language;
  flow?: string[];
}) {
  const [cards, setCards] = useState<Picture[]>([]);
  const [index, select] = useState(0),
    [open, setOpen] = useState(false),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(false);
  const rw = language === "rw";
  const area =
    /\\int(?![a-zA-Z])|∫|\bdefinite integral\b|area under (?:a|the) curve/i.test(
      text,
    ) && /P\s*\(\s*t\s*\)/i.test(text);
  const items = flow?.map((label) => ({ label, detail: "" })) ?? cards;
  const expanded = open || !!flow;
  if (!ask && !area && !flow) return null;
  async function toggle() {
    if (open || area || cards.length || !ask) {
      setOpen(!open);
      return;
    }
    setLoading(true);
    setError(false);
    try {
      const result = await ask(
        "Illustrate the current lesson for a child. Use a concrete everyday example or a labelled sequence of events, in the requested language. Give exactly 3 or 4 separate lines. Each line must contain one matching emoji, a short label, a vertical bar | and one simple sentence explaining what to picture. No heading or code.",
        language,
        { name: "Lesson illustration", page: 1, text: text.slice(-7900) },
      );
      const parts = pictureCards(result.text);
      if (parts.length < 2) throw Error();
      setCards(parts);
      setOpen(true);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }
  return (
    <section className="lesson-picture">
      {!flow && (
        <button
          type="button"
          className="picture-toggle"
          aria-expanded={open}
          disabled={loading}
          onClick={toggle}
        >
          <ImagePlus size={16} />
          {loading
            ? rw
              ? "Tegereza…"
              : "Preparing illustration…"
            : open
              ? rw
                ? "Hisha ishusho"
                : "Hide illustration"
              : rw
                ? "Nyereka ishusho"
                : "Show illustration"}
          <ChevronDown size={15} />
        </button>
      )}
      {error && (
        <p role="status">
          {rw
            ? "Ongera ugerageze."
            : "I couldn’t make that illustration. Try again."}
        </p>
      )}
      {expanded &&
        (area && !flow ? (
          <AreaExample rw={rw} />
        ) : (
          <div className="picture-strip">
            {items.map((card, i) => (
              <div key={i}>
                {i > 0 && <ArrowRight size={16} />}
                {card.detail ? (
                  <button
                    type="button"
                    aria-pressed={index === i}
                    onClick={() => select(i)}
                  >
                    <MathText text={card.label} />
                  </button>
                ) : (
                  <span>
                    <MathText text={card.label} />
                  </span>
                )}
              </div>
            ))}
            {items[index]?.detail && (
              <p aria-live="polite">
                <MathText text={items[index].detail} />
              </p>
            )}
          </div>
        ))}
    </section>
  );
}
