import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  BookOpen,
  ChartSpline,
  Check,
  ChevronLeft,
  ChevronRight,
  Feather,
  NotebookPen,
  Plus,
  ScanLine,
  Sparkles,
} from "lucide-react";
import { WorkedLesson } from "./WorkedLesson";
import { solvePage } from "./lesson";
import { Graph } from "./Graph";
import { findGraph } from "./graphs";
import { sketchTrend } from "./sketchTrend";
import { Sketch, sketchImage, type Stroke } from "./Sketch";
import { studyKey, useStudyState } from "./studyStorage";
import type { Workspace, Language, TurnOutput } from "../model";
import { FractionBoard } from "../components/FractionBoard";

type Answer = { question: string; response: TurnOutput };
type Page = {
  id: string;
  title: string;
  mode: "Notebook" | "Freehand";
  notes: string;
  lines: Stroke[];
  transcript: string;
  replies: Answer[];
};
type Book = { current: string; pages: Page[] };
export type PlotRequest = { id: string; equation: string };
const newPage = (n: number, id: string): Page => ({
  id,
  title: "Page " + n,
  mode: "Notebook",
  notes: "",
  lines: [],
  transcript: "",
  replies: [],
});
function newBook(): Book {
  const page = newPage(1, "first-page");
  return { current: page.id, pages: [page] };
}

async function recognizeLines(lines: Stroke[], read: Workspace["readDrawing"]) {
  const url = sketchImage(lines);
  if (read) return (await read(url.split(",")[1])).trim();
  const trend = sketchTrend(lines);
  if (trend)
    return (
      "Unscaled line graph: " +
      trend +
      " from left to right. The axes have no labelled values."
    );
  const { recognize } = await import("./recognize");
  const blob = await (await fetch(url)).blob();
  return (
    await recognize(new File([blob], "canvas.png", { type: "image/png" }))
  ).trim();
}

export function Board({
  w,
  language,
  plotRequest,
  visible,
}: {
  w: Workspace;
  language: Language;
  plotRequest?: PlotRequest;
  visible: boolean;
}) {
  const [book, setBook, saved] = useStudyState<Book>(
    studyKey(w, "notebook"),
    newBook,
    !w.sample,
  );
  const page = book.pages.find((p) => p.id === book.current) ?? book.pages[0];
  const [prompt, setPrompt] = useState(""),
    [error, setError] = useState(""),
    [pending, setPending] = useState(false),
    [reading, setReading] = useState(false);
  const [auto, setAuto] = useState(false);
  const lastPlot = useRef(""),
    readVersion = useRef(0),
    askLock = useRef(false),
    autoAttempt = useRef<Stroke[] | null>(null);
  const responseEnd = useRef<HTMLDivElement>(null);
  function update(id: string, patch: Partial<Page>) {
    setBook((old) => ({
      ...old,
      pages: old.pages.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  }
  function resetTools() {
    readVersion.current++;
    setReading(false);
    setPrompt("");
    setError("");
    autoAttempt.current = null;
  }
  function select(id: string) {
    resetTools();
    setBook((old) => ({ ...old, current: id }));
  }
  function addPage(equation?: string) {
    resetTools();
    const id = crypto.randomUUID();
    setBook((old) => {
      const item = newPage(old.pages.length + 1, id);
      if (equation) {
        item.title = "Graph study";
        item.notes = equation;
      }
      return { current: item.id, pages: [...old.pages, item] };
    });
  }
  useEffect(() => {
    if (plotRequest && lastPlot.current !== plotRequest.id) {
      lastPlot.current = plotRequest.id;
      addPage(plotRequest.equation);
    }
  }, [plotRequest]);
  async function decode() {
    const version = ++readVersion.current;
    setReading(true);
    setError("");
    try {
      const text = await recognizeLines(page.lines, w.readDrawing);
      if (version !== readVersion.current) return "";
      if (!text || text === "?") throw Error();
      const result = text.slice(0, 500);
      update(page.id, { transcript: result });
      return result;
    } catch {
      if (version === readVersion.current)
        setError(
          "I couldn’t read that sketch. Type what it shows below, or add labels and try again.",
        );
      return "";
    } finally {
      if (version === readVersion.current) setReading(false);
    }
  }
  useEffect(() => {
    if (
      !auto ||
      !visible ||
      page.mode !== "Freehand" ||
      !page.lines.length ||
      page.transcript ||
      autoAttempt.current === page.lines ||
      pending
    )
      return;
    const timer = setTimeout(() => {
      autoAttempt.current = page.lines;
      void decode();
    }, 1600);
    return () => clearTimeout(timer);
  }, [auto, visible, page.id, page.mode, page.lines, page.transcript, pending]);
  const content = page.mode === "Notebook" ? page.notes : page.transcript;
  const noteGraph = findGraph(content);
  const recentAnswer = page.replies.at(-1);
  const pageGraph =
    noteGraph ??
    (recentAnswer
      ? findGraph(recentAnswer.question, recentAnswer.response.text)
      : null);
  async function ask() {
    if (askLock.current || reading) return;
    if (
      !prompt.trim() &&
      !content.trim() &&
      !(page.mode === "Freehand" && page.lines.length)
    )
      return;
    askLock.current = true;
    setPending(true);
    setError("");
    try {
      let material = content.trim();
      if (page.mode === "Freehand" && !material && page.lines.length) {
        material = await decode();
        if (!material) return;
      }
      const question = prompt.trim() || material;
      const response = await solvePage(
        w,
        language,
        page.title,
        material,
        page.replies,
        prompt.trim(),
      );
      const entry = { question, response };
      setBook((old) => ({
        ...old,
        pages: old.pages.map((p) =>
          p.id === page.id ? { ...p, replies: [...p.replies, entry] } : p,
        ),
      }));
      setPrompt("");
      requestAnimationFrame(() =>
        responseEnd.current?.previousElementSibling?.scrollIntoView({
          block: "start",
          behavior: "smooth",
        }),
      );
    } catch {
      setError(
        "The tutor couldn’t answer. Your work is here. Try asking again.",
      );
    } finally {
      askLock.current = false;
      setPending(false);
    }
  }
  const index = book.pages.indexOf(page);
  return (
    <main className="desk-view">
      <div className="view-heading">
        <div>
          <div className="breadcrumb">
            {w.sample ? "Sample workspace" : "Study workspace"}{" "}
            <ChevronRight size={13} /> Canvas
          </div>
          <h1>Study canvas</h1>
          <p>Write, sketch, and work through ideas with your tutor.</p>
        </div>
        <div className="mode-switch" aria-label="Canvas mode">
          {(["Notebook", "Freehand"] as const).map((mode) => {
            const Icon = mode === "Notebook" ? BookOpen : Feather;
            return (
              <button
                key={mode}
                aria-pressed={page.mode === mode}
                disabled={pending}
                onClick={() => {
                  resetTools();
                  update(page.id, { mode });
                }}
              >
                <Icon size={16} />
                {mode}
              </button>
            );
          })}
        </div>
      </div>
      <div className="canvas-layout">
        <section className="paper-card surface">
          <header className="paper-heading">
            <span className="tile-icon lavender">
              <NotebookPen size={19} />
            </span>
            <input
              aria-label="Page title"
              maxLength={60}
              value={page.title}
              onChange={(e) => update(page.id, { title: e.target.value })}
            />
            <span className="save-note">
              <Check size={13} />
              {saved
                ? w.sample
                  ? "Saved in this tab"
                  : "Saved on this device"
                : "In memory only"}
            </span>
          </header>
          {page.mode === "Notebook" ? (
            <textarea
              className="ruled-paper"
              aria-label="Notebook page"
              placeholder="Write a question or try y = 2x + 1…"
              maxLength={8000}
              value={page.notes}
              onChange={(e) => update(page.id, { notes: e.target.value })}
            />
          ) : (
            <>
              <Sketch
                key={page.id}
                lines={page.lines}
                change={(lines) => {
                  readVersion.current++;
                  setReading(false);
                  setError("");
                  update(page.id, { lines, transcript: "" });
                }}
              />
              <div className="ink-actions">
                <button
                  className="light-button"
                  disabled={!page.lines.length || reading || pending}
                  onClick={() => void decode()}
                >
                  <ScanLine size={15} />
                  {reading ? "Reading…" : "Read sketch"}
                </button>
                <label>
                  <input
                    type="checkbox"
                    checked={auto}
                    onChange={(e) => setAuto(e.target.checked)}
                  />
                  Auto-read after a pause
                </label>
              </div>
              {(page.lines.length > 0 || page.transcript) && (
                <label className="transcript">
                  What the tutor reads
                  <textarea
                    aria-label="Sketch interpretation"
                    value={page.transcript}
                    maxLength={500}
                    placeholder="Add or correct the words, equation, or points from your sketch."
                    onChange={(e) => {
                      readVersion.current++;
                      setReading(false);
                      update(page.id, { transcript: e.target.value });
                    }}
                  />
                </label>
              )}
            </>
          )}
          <footer className="page-controls">
            <div>
              <button
                title="Previous page"
                aria-label="Previous page"
                disabled={index === 0 || pending}
                onClick={() => select(book.pages[index - 1].id)}
              >
                <ChevronLeft size={17} />
              </button>
              <span>
                {index + 1} / {book.pages.length}
              </span>
              <button
                title="Next page"
                aria-label="Next page"
                disabled={index === book.pages.length - 1 || pending}
                onClick={() => select(book.pages[index + 1].id)}
              >
                <ChevronRight size={17} />
              </button>
            </div>
            <button
              className="light-button"
              disabled={pending}
              onClick={() => addPage()}
            >
              <Plus size={15} />
              New page
            </button>
            <button
              className="ink-button finish-page"
              disabled={
                pending ||
                reading ||
                (!prompt.trim() &&
                  !content.trim() &&
                  !(page.mode === "Freehand" && page.lines.length))
              }
              onClick={() => void ask()}
            >
              <Check size={16} />
              {reading ? "Reading…" : pending ? "Working…" : "Done"}
            </button>
          </footer>
        </section>
        <section className="canvas-tutor surface">
          <div className="panel-title">
            <span className="tile-icon mint">
              <Sparkles size={18} />
            </span>
            <h2>Canvas tutor</h2>
          </div>
          {!page.replies.length && (
            <div className="tutor-empty">
              <span className="tutor-glyph">
                <Sparkles size={30} />
              </span>
              <h3>Work through this page</h3>
              <p>
                Write or draw, then choose Done. Ask follow-up questions here or
                add to your drawing.
              </p>
            </div>
          )}
          <div className="canvas-conversation" aria-live="polite">
            {page.replies.map((r, i) => {
              const isCurrentPlot =
                i === page.replies.length - 1 &&
                (!noteGraph ||
                  r.question === content ||
                  r.question.endsWith("\n\nMy page:\n" + content));
              const graph = isCurrentPlot
                ? null
                : findGraph(r.question, r.response.text);
              return (
                <article key={i}>
                  <small>Your question</small>
                  <p className="canvas-question">{r.question}</p>
                  <strong>
                    <Sparkles size={13} />
                    TR Tutor
                  </strong>
                  <WorkedLesson
                    question={r.question}
                    text={r.response.text}
                    graph={false}
                    language={language}
                    ask={w.askFile}
                    visual={visible && i === page.replies.length - 1}
                  />
                  {graph && <Graph graph={graph} />}
                  {r.response.visual && <FractionBoard interactive />}
                  {r.response.source && <small>{r.response.source}</small>}
                  {r.response.webSources?.map((link) => (
                    <a
                      key={link.url}
                      href={link.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {link.title}
                    </a>
                  ))}
                </article>
              );
            })}
            <div ref={responseEnd} />
          </div>
          <form
            className="canvas-ask"
            onSubmit={(e) => {
              e.preventDefault();
              void ask();
            }}
          >
            <textarea
              aria-label="Ask about this page"
              placeholder={
                page.replies.length
                  ? "Ask about a step or your next idea…"
                  : "Ask about this page…"
              }
              disabled={pending}
              rows={2}
              maxLength={500}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
            />
            <button
              className="ink-button"
              disabled={
                pending ||
                reading ||
                (!prompt.trim() &&
                  !content.trim() &&
                  !(page.mode === "Freehand" && page.lines.length))
              }
            >
              {pending ? "Working…" : "Ask tutor"}
              <ArrowUp size={16} />
            </button>
          </form>
          {error && (
            <p role="alert" className="inline-error">
              {error}
            </p>
          )}
        </section>
        {pageGraph && (
          <section className="page-graph surface">
            <div className="panel-title">
              <span className="tile-icon blue">
                <ChartSpline size={18} />
              </span>
              <h2>
                {noteGraph ? "Graph on this page" : "Graph from your tutor"}
              </h2>
            </div>
            <Graph graph={pageGraph} />
          </section>
        )}
      </div>
    </main>
  );
}
