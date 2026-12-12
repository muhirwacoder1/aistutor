import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BookMarked,
  BookOpen,
  CalendarDays,
  ChartSpline,
  ChevronRight,
  GraduationCap,
  NotebookPen,
} from "lucide-react";
import { Graph } from "./Graph";
import { findGraph } from "./graphs";
import type { Workspace } from "../model";
import { practiceSets } from "./practice";
import type { Mode } from "./Stage";

const previews = [
  { name: "Quadratic", eq: "y = x²" },
  { name: "Linear", eq: "y = 2x + 1" },
  { name: "Wave", eq: "y = sin(x)" },
];
export function Overview({
  w,
  go,
  shelf,
  plot,
}: {
  w: Workspace;
  go: (mode: Mode) => void;
  shelf: () => void;
  plot: (eq: string) => void;
}) {
  const [selected, setSelected] = useState(0);
  const example = previews[selected],
    graph = findGraph(example.eq)!;
  const lessons = w.rows.filter((r) => r.status === "published");
  return (
    <main className="desk-view overview">
      <div className="view-heading">
        <div>
          <div className="breadcrumb">
            <span className="online-dot" />
            {w.sample ? "Sample workspace" : w.school}
            <ChevronRight size={12} />
            Overview
          </div>
          <h1>
            {w.firstName
              ? "Welcome back, " + w.firstName + "."
              : "Your study space."}
          </h1>
          <p>Pick up your notebook, explore a graph, or practise a skill.</p>
        </div>
        <div className="date-chip">
          <CalendarDays size={15} />
          {new Intl.DateTimeFormat(undefined, {
            month: "short",
            day: "numeric",
            weekday: "short",
          }).format(new Date())}
        </div>
      </div>
      <div className="dashboard-grid">
        <section className="notebook-hero">
          <img
            className="notebook-art"
            src="/study-notebook.jpg"
            alt=""
            fetchPriority="high"
          />
          <div className="hero-content">
            <span className="hero-category">
              <NotebookPen size={15} />
              Study canvas
            </span>
            <h2>
              Your digital
              <br />
              notebook.
            </h2>
            <p>Think on paper. Get help right where you write.</p>
            <button className="ink-button" onClick={() => go("Canvas")}>
              Open canvas
              <ArrowUpRight size={16} />
            </button>
          </div>
        </section>
        <section className="practice-hero">
          <div className="practice-card-top">
            <span className="hero-category">
              <GraduationCap size={16} />
              Quizzes
            </span>
            <span className="practice-count">{practiceSets.length} sets</span>
          </div>
          <div className="deck-art" aria-hidden="true">
            <i />
            <i />
            <i>
              <span>½</span>
              <b>¼</b>
            </i>
          </div>
          <div className="practice-card-bottom">
            <div>
              <h2>Practice studio</h2>
              <p>Short sets with feedback on every answer.</p>
            </div>
            <button
              className="round-action"
              aria-label="Open practice studio"
              onClick={() => go("Quizzes")}
            >
              <ArrowUpRight size={19} />
            </button>
          </div>
        </section>
        <section className="surface explorer-card">
          <header className="panel-title">
            <span className="tile-icon blue">
              <ChartSpline size={19} />
            </span>
            <h2>Graph explorer</h2>
            <button className="panel-link" onClick={() => plot(example.eq)}>
              Open in canvas
              <ArrowUpRight size={14} />
            </button>
          </header>
          <div className="graph-presets" aria-label="Graph examples">
            {previews.map((item, i) => (
              <button
                key={item.name}
                aria-pressed={i === selected}
                onClick={() => setSelected(i)}
              >
                {item.name}
              </button>
            ))}
          </div>
          <Graph graph={graph} compact />
        </section>
        <section className="surface shelf-card">
          <header className="panel-title">
            <span className="tile-icon peach">
              <BookOpen size={19} />
            </span>
            <h2>Lesson shelf</h2>
            <button
              className="panel-link"
              aria-label="Browse lesson shelf"
              onClick={shelf}
            >
              <ArrowUpRight size={16} />
            </button>
          </header>
          <p>Pages published for your class.</p>
          {lessons.length ? (
            <ul>
              {lessons.slice(0, 3).map((row, i) => (
                <li key={row.id}>
                  <span className={"lesson-icon tone-" + i}>
                    <BookMarked size={16} />
                  </span>
                  <div>
                    <strong>{row.title}</strong>
                    <small>Page {row.page}</small>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="shelf-empty">
              {w.busy
                ? "Loading lessons…"
                : "Your teacher’s published pages will appear here."}
            </p>
          )}
          <button className="light-button" onClick={shelf}>
            Browse lessons
            <ArrowRight size={14} />
          </button>
        </section>
      </div>
    </main>
  );
}
