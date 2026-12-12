import { useId, useRef, useEffect, useState } from "react";
import { ChartNoAxesCombined, Table2 } from "lucide-react";
import { ticks, type Point, type StudyGraph } from "./graphs";

const format = (n: number) => Number(n.toPrecision(4)).toString();
function bounds(values: number[], includeZero = false): [number, number] {
  const min = Math.min(...values, ...(includeZero ? [0] : [])),
    max = Math.max(...values, ...(includeZero ? [0] : []));
  return min === max ? [min - 1, max + 1] : [min, max];
}
export function Graph({
  graph,
  compact = false,
}: {
  graph: StudyGraph;
  compact?: boolean;
}) {
  const frame = useRef<HTMLElement>(null);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const el = frame.current;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width) setNarrow(entry.contentRect.width < 410);
    });
    if (el) observer.observe(el);
    return () => observer.disconnect();
  }, [graph.kind]);
  const width = narrow ? 340 : 560,
    height = narrow ? 205 : 250,
    left = narrow ? 40 : 55,
    right = width - 24,
    top = 20,
    bottom = height - 43;
  const id = useId().replace(/:/g, "");
  const bars = graph.kind === "bars" ? graph.values : null;
  let points: Point[] = [];
  if (graph.kind === "function") {
    const [a, b] = graph.range;
    points = Array.from({ length: 321 }, (_, i) => {
      const x = a + ((b - a) * i) / 320;
      return { x, y: graph.at(x) };
    });
  } else if (graph.kind === "points") points = graph.points;
  const finite = points.filter(
    (p) => Number.isFinite(p.y) && Math.abs(p.y) < 1e12 && Math.abs(p.x) < 1e12,
  );
  if (!bars && !finite.length)
    return (
      <p className="graph-note" role="status">
        There are no finite points in this range.
      </p>
    );
  const [xmin, xmax] =
    graph.kind === "function"
      ? graph.range
      : bounds(finite.map((p) => p.x).concat(bars ? [0, bars.length] : []));
  let ys = bars ? bars.map((p) => p.value) : finite.map((p) => p.y);
  if (graph.kind === "function" && finite.length > 30) {
    const sorted = [...ys].sort((a, b) => a - b);
    const low = sorted[Math.floor(sorted.length * 0.04)],
      high = sorted[Math.floor(sorted.length * 0.96)];
    const spread = Math.max(1, high - low);
    ys = ys.filter((y) => y >= low - spread && y <= high + spread);
  }
  const [ymin, ymax] = bounds(ys, !!bars);
  const xt = ticks(xmin, xmax),
    yt = ticks(ymin, ymax);
  const x = (v: number) =>
    left + ((v - xt[0]) / (xt.at(-1)! - xt[0])) * (right - left);
  const y = (v: number) =>
    bottom - ((v - yt[0]) / (yt.at(-1)! - yt[0])) * (bottom - top);
  let path = "",
    prior: Point | undefined;
  for (const p of points) {
    const py = y(p.y);
    if (
      !Number.isFinite(py) ||
      py < top - 2 * (bottom - top) ||
      py > bottom + 2 * (bottom - top)
    ) {
      prior = undefined;
      continue;
    }
    const discontinuity =
      graph.kind === "function" &&
      prior &&
      Math.abs(y(prior.y) - py) > bottom - top;
    path +=
      (prior && !discontinuity ? "L" : "M") +
      x(p.x).toFixed(2) +
      " " +
      py.toFixed(2) +
      " ";
    prior = p;
  }
  const samples =
    graph.kind === "function"
      ? xt
          .filter((n) => n >= xmin && n <= xmax)
          .map((n) => ({ x: n, y: graph.at(n) }))
          .filter((p) => Number.isFinite(p.y) && Math.abs(p.y) < 1e12)
      : finite;
  const rows = bars
    ? bars.map((b) => [b.name, format(b.value)])
    : samples.map((p) => [format(p.x), format(p.y)]);
  return (
    <figure ref={frame} className={"study-graph" + (compact ? " compact" : "")}>
      <figcaption>
        <span className="graph-symbol">
          <ChartNoAxesCombined size={16} />
        </span>
        <strong>
          {graph.label.replace(/\^2\b/g, "²").replace(/\^3\b/g, "³")}
        </strong>
      </figcaption>
      <svg
        viewBox={"0 0 " + width + " " + height}
        role="img"
        aria-label={
          graph.label +
          (bars
            ? " · " + bars.map((b) => b.name + " " + b.value).join(", ")
            : ", horizontal x axis and vertical y axis")
        }
      >
        <defs>
          <clipPath id={id}>
            <rect
              x={left - 3}
              y={top - 3}
              width={right - left + 6}
              height={bottom - top + 6}
            />
          </clipPath>
        </defs>
        {yt.map((n) => (
          <g key={n}>
            <line
              className={n === 0 ? "axis" : "grid-line"}
              x1={left}
              x2={right}
              y1={y(n)}
              y2={y(n)}
            />
            <text x={left - 9} y={y(n) + 4} textAnchor="end">
              {format(n)}
            </text>
          </g>
        ))}
        {!bars &&
          xt.map((n) => (
            <g key={n}>
              <line
                className={n === 0 ? "axis" : "grid-line"}
                x1={x(n)}
                x2={x(n)}
                y1={top}
                y2={bottom}
              />
              <text x={x(n)} y={bottom + 18} textAnchor="middle">
                {format(n)}
              </text>
            </g>
          ))}
        {!bars && (
          <>
            <text className="axis-name" x={left - 18} y={top - 7}>
              y
            </text>
            <text className="axis-name" x={right + 9} y={bottom + 18}>
              x
            </text>
          </>
        )}
        <g clipPath={"url(#" + id + ")"}>
          {(graph.kind === "function" ||
            (graph.kind === "points" && graph.connect)) && (
            <path className="data-line" d={path} />
          )}
          {graph.kind === "points" &&
            finite.map((p, i) => (
              <circle
                className="data-point"
                key={i}
                cx={x(p.x)}
                cy={y(p.y)}
                r={4.5}
              >
                <title>
                  {format(p.x)}, {format(p.y)}
                </title>
              </circle>
            ))}
        </g>
        {bars?.map((b, i) => {
          const slot = (right - left) / bars.length,
            center = left + slot * (i + 0.5);
          return (
            <g key={i}>
              <rect
                className="data-bar"
                x={center - slot * 0.29}
                width={slot * 0.58}
                y={Math.min(y(0), y(b.value))}
                height={Math.abs(y(0) - y(b.value))}
                rx={3}
              >
                <title>
                  {b.name} · {b.value}
                </title>
              </rect>
              <text x={center} y={bottom + 18} textAnchor="middle">
                {b.name.slice(0, Math.max(2, Math.floor(slot / 8)))}
              </text>
            </g>
          );
        })}
      </svg>
      {!compact && (
        <details>
          <summary>
            <Table2 size={15} />
            View values
          </summary>
          <div className="values-table">
            <table>
              <thead>
                <tr>
                  <th>{bars ? "Category" : "x"}</th>
                  <th>{bars ? "Value" : "y"}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(([a, b], i) => (
                  <tr key={i}>
                    <td>{a}</td>
                    <td>{b}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </figure>
  );
}
