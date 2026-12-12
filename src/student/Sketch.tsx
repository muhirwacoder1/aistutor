import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Hand, Pencil, Undo2, Redo2, Minus, Plus, Eraser } from "lucide-react";
import type { Point } from "./graphs";

export type Stroke = Point[];
function paint(
  ctx: CanvasRenderingContext2D,
  strokes: Stroke[],
  color = "#262435",
) {
  ctx.lineWidth = 2.8;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = ctx.fillStyle = color;
  for (const [first, ...rest] of strokes) {
    if (!first) continue;
    ctx.beginPath();
    if (!rest.length) {
      ctx.arc(first.x, first.y, 1.4, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.moveTo(first.x, first.y);
    for (const p of rest) ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
}
export function sketchImage(strokes: Stroke[]) {
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  for (const line of strokes)
    for (const p of line) {
      left = Math.min(left, p.x);
      top = Math.min(top, p.y);
      right = Math.max(right, p.x);
      bottom = Math.max(bottom, p.y);
    }
  const w = right - left + 36,
    h = bottom - top + 36,
    scale = Math.min(2, 1100 / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(w * scale));
  canvas.height = Math.max(1, Math.ceil(h * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(scale, scale);
  ctx.translate(18 - left, 18 - top);
  paint(ctx, strokes);
  return canvas.toDataURL("image/png");
}
function distance(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    t = Math.max(
      0,
      Math.min(
        1,
        ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1),
      ),
    );
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}
export function Sketch({
  lines,
  change,
}: {
  lines: Stroke[];
  change: (lines: Stroke[]) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null),
    pointer = useRef<number | null>(null);
  const [tool, setTool] = useState<"Pen" | "Pan" | "Eraser">("Pen"),
    [zoom, setZoom] = useState(1),
    [pan, setPan] = useState({ x: 0, y: 0 });
  const [ink, setInk] = useState<Stroke>([]),
    drawing = useRef<Stroke>([]),
    last = useRef<Point>({ x: 0, y: 0 });
  const [undo, setUndo] = useState<Stroke[][]>([]),
    [redo, setRedo] = useState<Stroke[][]>([]);
  const erased = useRef<Set<number>>(new Set()),
    [removed, setRemoved] = useState<Set<number>>(new Set());
  function commit(next: Stroke[]) {
    setUndo((history) => [...history.slice(-29), lines]);
    setRedo([]);
    change(next);
  }
  useEffect(() => {
    const c = canvas.current!;
    function redraw() {
      const r = c.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const d = Math.min(window.devicePixelRatio || 1, 2);
      c.width = Math.round(r.width * d);
      c.height = Math.round(r.height * d);
      const ctx = c.getContext("2d")!;
      ctx.scale(d, d);
      ctx.translate(pan.x, pan.y);
      ctx.scale(zoom, zoom);
      paint(
        ctx,
        [...lines.filter((_, i) => !removed.has(i)), ink],
        getComputedStyle(c).color,
      );
    }
    redraw();
    const observer = new ResizeObserver(redraw);
    observer.observe(c);
    return () => observer.disconnect();
  }, [lines, ink, pan, zoom, removed]);
  function position(e: PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function mark(p: Point) {
    const pt = { x: (p.x - pan.x) / zoom, y: (p.y - pan.y) / zoom };
    if (tool === "Pen") {
      drawing.current.push(pt);
      setInk([...drawing.current]);
    }
    if (tool === "Eraser") {
      lines.forEach((row, i) => {
        if (row.some((a, j) => distance(pt, a, row[j + 1] ?? a) < 10 / zoom))
          erased.current.add(i);
      });
      setRemoved(new Set(erased.current));
    }
  }
  function down(e: PointerEvent<HTMLCanvasElement>) {
    if (e.button !== 0 || pointer.current !== null) return;
    pointer.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = [];
    erased.current = new Set();
    last.current = position(e);
    mark(last.current);
  }
  function move(e: PointerEvent<HTMLCanvasElement>) {
    if (pointer.current !== e.pointerId) return;
    const p = position(e),
      dx = p.x - last.current.x,
      dy = p.y - last.current.y;
    if (tool === "Pan") setPan((old) => ({ x: old.x + dx, y: old.y + dy }));
    else mark(p);
    last.current = p;
  }
  function finish(e: PointerEvent<HTMLCanvasElement>) {
    if (pointer.current !== e.pointerId) return;
    pointer.current = null;
    if (drawing.current.length) commit([...lines, drawing.current]);
    if (erased.current.size)
      commit(lines.filter((_, i) => !erased.current.has(i)));
    drawing.current = [];
    erased.current = new Set();
    setInk([]);
    setRemoved(new Set());
  }
  return (
    <div className="sketch-body">
      <div className="sketch-toolbar" role="group" aria-label="Drawing tools">
        {(
          [
            ["Pen", Pencil],
            ["Eraser", Eraser],
            ["Pan", Hand],
          ] as const
        ).map(([name, Icon]) => (
          <button
            key={name}
            title={name}
            aria-label={name}
            aria-pressed={tool === name}
            onClick={() => setTool(name)}
          >
            <Icon size={17} />
          </button>
        ))}
        <span className="tool-divider" />
        <button
          title="Undo"
          aria-label="Undo stroke"
          disabled={!undo.length}
          onClick={() => {
            setRedo([...redo, lines]);
            change(undo.at(-1)!);
            setUndo(undo.slice(0, -1));
          }}
        >
          <Undo2 size={17} />
        </button>
        <button
          title="Redo"
          aria-label="Redo stroke"
          disabled={!redo.length}
          onClick={() => {
            setUndo([...undo, lines]);
            change(redo.at(-1)!);
            setRedo(redo.slice(0, -1));
          }}
        >
          <Redo2 size={17} />
        </button>
        <span className="tool-divider" />
        <button
          title="Zoom out"
          aria-label="Zoom out"
          disabled={zoom <= 0.5}
          onClick={() => setZoom(zoom - 0.25)}
        >
          <Minus size={15} />
        </button>
        <output>{zoom * 100}%</output>
        <button
          title="Zoom in"
          aria-label="Zoom in"
          disabled={zoom >= 3}
          onClick={() => setZoom(zoom + 0.25)}
        >
          <Plus size={15} />
        </button>
      </div>
      <div
        className="sketch-paper"
        style={{
          backgroundSize: 18 * zoom + "px " + 18 * zoom + "px",
          backgroundPosition: pan.x + "px " + pan.y + "px",
        }}
      >
        {!lines.length && !ink.length && <span>Write or sketch here</span>}
        <canvas
          aria-label="Drawing canvas"
          ref={canvas}
          style={{ cursor: tool === "Pan" ? "grab" : "crosshair" }}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={finish}
          onPointerCancel={finish}
          onLostPointerCapture={finish}
        />
      </div>
    </div>
  );
}
