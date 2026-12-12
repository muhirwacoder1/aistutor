import { useEffect, useState, useId } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { MathText } from "./MathText";
import { Graph } from "./Graph";
import { findGraph } from "./graphs";
import { Osmosis } from "./Osmosis";
import { lessonParts, topic } from "./lesson";
import { Illustration } from "./Illustration";
import type { Language, Workspace } from "../model";
import "./workedLesson.css";

function MotionLab({ gravity }: { gravity: boolean }) {
  const id = useId().replace(/:/g, "");
  const [alternate, setAlternate] = useState(false),
    [progress, setProgress] = useState(0),
    [playing, play] = useState(false);
  const acceleration = alternate ? 1.62 : 9.81;
  const duration = gravity ? Math.sqrt(20 / acceleration) : 2;
  useEffect(() => {
    if (!playing) return;
    let frame = 0,
      previous = performance.now(),
      position = progress;
    const step = (now: number) => {
      position = Math.min(
        1,
        position + Math.min(80, now - previous) / (duration * 2000),
      );
      previous = now;
      setProgress(position);
      if (position < 1) frame = requestAnimationFrame(step);
      else play(false);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [playing, duration]);
  const t = progress * duration;
  const hit = t >= 1;
  const a =
    38 + 116 * Math.min(t, 1) + (alternate ? 58 * Math.max(0, t - 1) : 0);
  const b = 182 + (alternate ? 58 : 116) * Math.max(0, t - 1);
  const ball = (x: number, y: number, side: number) => (
    <g transform={`translate(${x} ${y})`}>
      <circle r="14" fill={`url(#${id}${side})`} />
      <circle cx="-5" cy="-6" r="3" fill="white" opacity=".55" />
    </g>
  );
  return (
    <div className="motion-lab">
      <header>
        <strong>{gravity ? "Free fall · 10 m" : "Equal masses"}</strong>
        <select
          aria-label="Simulation setup"
          value={Number(alternate)}
          onChange={(e) => {
            setAlternate(e.target.value === "1");
            setProgress(0);
            play(false);
          }}
        >
          <option value="0">{gravity ? "Earth" : "Elastic"}</option>
          <option value="1">{gravity ? "Moon" : "Stick together"}</option>
        </select>
      </header>
      <svg
        viewBox="0 0 340 184"
        role="img"
        aria-label={
          gravity
            ? "A ball released from rest falls ten metres without air resistance"
            : "Two equal masses in a head-on collision"
        }
      >
        <defs>
          {["#6850ce", "#14766a"].map((color, i) => (
            <radialGradient key={color} id={id + i} cx=".3" cy=".25" r=".78">
              <stop stopColor={i ? "#8cf3cb" : "#c6b6ff"} />
              <stop offset="1" stopColor={color} />
            </radialGradient>
          ))}
        </defs>
        <path d="M16 160H324" stroke="#879790" />
        {Array.from({ length: 31 }, (_, i) => (
          <path key={i} d={`M${20 + i * 10} 160l-5 6`} stroke="#c5cec9" />
        ))}
        {gravity ? (
          <>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <g key={i}>
                <path
                  d={`M50 ${26 + i * 24}h100`}
                  stroke="#c8c8da"
                  strokeDasharray="3 4"
                />
                <text x="12" y={30 + i * 24}>
                  {10 - 2 * i} m
                </text>
              </g>
            ))}
            {Array.from(
              { length: 10 },
              (_, i) =>
                i / 10 < progress && (
                  <circle
                    key={i}
                    cx="104"
                    cy={26 + 120 * (i / 10) ** 2}
                    r="3"
                    fill="#9b8bce"
                  />
                ),
            )}
            {ball(104, 26 + 120 * progress ** 2, 0)}
            <text x="177" y="52">
              Distance fallen
            </text>
            <text x="177" y="77" className="lab-number">
              {(10 * progress ** 2).toFixed(2)} m
            </text>
            <text x="177" y="107">
              Speed before impact
            </text>
            <text x="177" y="131" className="lab-number">
              {(acceleration * t).toFixed(2)} m/s
            </text>
          </>
        ) : (
          <>
            <text x="18" y="30">
              Before · A, B
            </text>
            <text x="18" y="53" className="lab-number">
              2, 0 m/s
            </text>
            <text x="196" y="30">
              After · A, B
            </text>
            <text x="196" y="53" className="lab-number">
              {alternate ? "1, 1" : "0, 2"} m/s
            </text>
            <path d="M168 76V160" stroke="#c4bccf" strokeDasharray="4 4" />
            {ball(a, 146, 0)}
            {ball(b, 146, 1)}
            <g style={{ fill: "white", fontWeight: 600 }} textAnchor="middle">
              <text x={a} y={150}>
                A
              </text>
              <text x={b} y={150}>
                B
              </text>
            </g>
            <g
              transform={`translate(${!hit ? a : alternate ? a + 14 : b} 110)`}
              stroke="#494358"
              fill="none"
              strokeWidth="2"
            >
              <path
                d={
                  alternate && hit
                    ? "M-10 0H10l-5 -5m5 5l-5 5"
                    : "M-20 0H20l-5 -5m5 5l-5 5"
                }
              />
            </g>
          </>
        )}
      </svg>
      <div className="lab-controls">
        <button
          aria-label={playing ? "Pause simulation" : "Play simulation"}
          onClick={() => {
            if (progress === 1) setProgress(0);
            play(!playing);
          }}
        >
          {playing ? <Pause size={15} /> : <Play size={15} />}
        </button>
        <input
          aria-label="Simulation time"
          type="range"
          min={0}
          max={1000}
          value={Math.round(progress * 1000)}
          onChange={(e) => {
            play(false);
            setProgress(+e.target.value / 1000);
          }}
        />
        <span>{t.toFixed(2)} s</span>
        <button
          aria-label="Reset simulation"
          onClick={() => {
            play(false);
            setProgress(0);
          }}
        >
          <RotateCcw size={15} />
        </button>
      </div>
      <p>
        {gravity
          ? "From rest, without air resistance. Distance = ½gt², with g = " +
            acceleration +
            " m/s²."
          : alternate
            ? "The masses stick and move together at 1 m/s. Momentum is conserved."
            : "The moving ball transfers its velocity to the stationary ball. Both have the same mass."}
      </p>
    </div>
  );
}

export function WorkedLesson({
  text,
  question = "",
  graph = true,
  visual = true,
  ask,
  language = "en",
}: {
  text: string;
  question?: string;
  graph?: boolean;
  visual?: boolean;
  ask?: Workspace["askFile"];
  language?: Language;
}) {
  const { steps, flow } = lessonParts(text);
  const kind = topic(question) ?? (findGraph(question) ? null : topic(text));
  const plot = graph && (findGraph(question, text) ?? findGraph(text));
  return (
    <div className="worked-lesson">
      {visual && (kind === "gravity" || kind === "collision") && (
        <MotionLab key={kind} gravity={kind === "gravity"} />
      )}
      {visual && kind === "osmosis" && <Osmosis />}
      {plot && <Graph graph={plot} />}
      {(flow || (visual && !kind && !plot && ask)) && (
        <Illustration
          key={text}
          text={question + "\n" + text}
          language={language}
          flow={flow}
          ask={ask}
        />
      )}
      <ol>
        {steps.map((s, i) => (
          <li key={i}>
            <span className="step-no">{i + 1}</span>
            <div>
              <MathText text={s} />
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
