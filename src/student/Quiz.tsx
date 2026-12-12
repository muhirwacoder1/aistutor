import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChartSpline,
  Check,
  ChevronRight,
  CircleCheck,
  Droplets,
  Layers3,
  Lightbulb,
  PieChart,
  RotateCcw,
  Shapes,
  Star,
  Target,
} from "lucide-react";
import { practiceSets, type SetId } from "./practice";
import { studyKey, useStudyState } from "./studyStorage";
import { Assignments } from "./Assignments";
import { Graph } from "./Graph";
import { findGraph } from "./graphs";
import type { Workspace } from "../model";

const icons = {
  fractions: PieChart,
  graphs: ChartSpline,
  geometry: Shapes,
  osmosis: Droplets,
};
type Attempt = {
  order: number[];
  at: number;
  answers: (number | null)[];
  choice: number | null;
  finished: boolean;
  review: boolean;
};
type Progress = {
  attempts: Partial<Record<SetId, Attempt>>;
  best: Partial<Record<SetId, number>>;
  open: SetId | null;
};
function start(order: number[], review = false): Attempt {
  return {
    order,
    at: 0,
    answers: order.map(() => null),
    choice: null,
    finished: false,
    review,
  };
}

export function Quiz({ workspace: w }: { workspace: Workspace }) {
  const [progress, setProgress, saved] = useStudyState<Progress>(
    studyKey(w, "practice"),
    () => ({ attempts: {}, best: {}, open: null }),
    !w.sample,
  );
  const [hint, setHint] = useState(false),
    [filter, setFilter] = useState("All subjects");
  const set = practiceSets.find((s) => s.id === progress.open),
    attempt = set && progress.attempts[set.id];
  const questionTitle = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const heading = questionTitle.current;
    if (heading && heading.getBoundingClientRect().height) {
      heading.focus({ preventScroll: true });
      if (heading.getBoundingClientRect().top < 0)
        heading.scrollIntoView({ block: "start" });
    }
  }, [set?.id, attempt?.at, attempt?.finished]);
  function open(id: SetId) {
    const topic = practiceSets.find((s) => s.id === id)!;
    setHint(false);
    setProgress((p) => ({
      ...p,
      open: id,
      attempts: {
        ...p.attempts,
        [id]: p.attempts[id] ?? start(topic.questions.map((_, i) => i)),
      },
    }));
  }
  function patch(next: Partial<Attempt>) {
    if (!set || !attempt) return;
    setProgress((p) => ({
      ...p,
      attempts: {
        ...p.attempts,
        [set.id]: { ...p.attempts[set.id]!, ...next },
      },
    }));
  }
  function leave() {
    setHint(false);
    setProgress((p) => ({ ...p, open: null }));
  }
  const completed = Object.keys(progress.best).length;
  if (!set || !attempt)
    return (
      <main className="desk-view quiz-lobby">
        <div className="view-heading">
          <div>
            <div className="breadcrumb">
              Study workspace <ChevronRight size={13} /> Quizzes
            </div>
            <h1>Practice studio</h1>
            <p>
              Pick a short set, check your thinking, and revisit what you miss.
            </p>
          </div>
        </div>
        <div className="quiz-banner">
          <div className="quiz-banner-icon">
            <Target size={31} />
          </div>
          <div>
            <h2>Your practice progress</h2>
            <p>
              {completed} of {practiceSets.length} sets completed
            </p>
          </div>
          <div className="quiz-milestones" aria-hidden="true">
            {practiceSets.map((s) => (
              <span
                key={s.id}
                className={progress.best[s.id] !== undefined ? "filled" : ""}
              />
            ))}
          </div>
        </div>
        <div className="lobby-heading">
          <h2>Practice sets</h2>
          <label>
            <span className="sr-only">Filter practice sets</span>
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              {["All subjects", "Mathematics", "Science"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="set-grid">
          {practiceSets
            .filter((s) => filter === "All subjects" || s.subject === filter)
            .map((s) => {
              const Icon = icons[s.id],
                previous = progress.attempts[s.id],
                best = progress.best[s.id];
              return (
                <button
                  key={s.id}
                  className={"set-card surface " + s.id}
                  onClick={() => open(s.id)}
                >
                  <div className="set-art">
                    <Icon size={42} strokeWidth={1.4} />
                    <span className="set-subject">{s.subject}</span>
                  </div>
                  <div className="set-copy">
                    <h3>{s.name}</h3>
                    <p>{s.summary}</p>
                    <small>
                      <Layers3 size={14} />
                      {s.questions.length} questions{" "}
                      {best !== undefined && (
                        <span>
                          · Best {best}/{s.questions.length}
                        </span>
                      )}
                    </small>
                    <span className="set-action">
                      {previous?.finished
                        ? "View results"
                        : previous
                          ? "Resume set"
                          : "Start set"}
                      <ArrowRight size={16} />
                    </span>
                  </div>
                </button>
              );
            })}
        </div>
        <Assignments w={w} />
        {!saved && (
          <p role="status">
            Practice progress is available until this page closes.
          </p>
        )}
      </main>
    );
  const { order, at, answers, choice } = attempt,
    idx = order[at],
    q = set.questions[idx],
    checked = answers[at] !== null;
  const correct = answers.filter(
    (a, i) => a === set.questions[order[i]].correct,
  ).length;
  const missed = order.filter(
    (n, i) => answers[i] !== set.questions[n].correct,
  );
  const graph = q.graph && findGraph(q.graph);
  function advance() {
    if (!set || !attempt) return;
    setHint(false);
    if (at + 1 < order.length) {
      patch({ at: at + 1, choice: answers[at + 1] });
      return;
    }
    setProgress((p) => ({
      ...p,
      attempts: { ...p.attempts, [set.id]: { ...attempt, finished: true } },
      best: attempt.review
        ? p.best
        : { ...p.best, [set.id]: Math.max(p.best[set.id] ?? 0, correct) },
    }));
  }
  return (
    <main className="desk-view quiz-session">
      <button className="back-link" onClick={leave}>
        <ArrowLeft size={16} />
        Practice studio
      </button>
      <div className="quiz-focus surface">
        {attempt.finished ? (
          <>
            <span className="result-mark">
              <Star size={28} />
            </span>
            <div className="kind-label">
              {set.name} · {attempt.review ? "Review" : "Practice"} results
            </div>
            <h1 tabIndex={-1} ref={questionTitle}>
              {correct} of {order.length} correct
            </h1>
            <p>
              {missed.length
                ? "Review the explanations and give the missed questions another try."
                : "You answered every question correctly."}
            </p>
            <div className="result-actions">
              {missed.length > 0 && (
                <button
                  className="ink-button"
                  onClick={() => {
                    setHint(false);
                    patch(start(missed, true));
                  }}
                >
                  <Target size={16} />
                  Retry missed questions
                </button>
              )}
              <button
                className="light-button"
                onClick={() => {
                  setHint(false);
                  patch(start(set.questions.map((_, i) => i)));
                }}
              >
                <RotateCcw size={15} />
                Practise full set
              </button>
            </div>
            <div className="review-list">
              {order.map((n, i) => {
                const row = set.questions[n],
                  right = answers[i] === row.correct;
                return (
                  <details key={n}>
                    <summary>
                      <span className={right ? "right-tag" : "wrong-tag"}>
                        {right ? "Correct" : "Review"}
                      </span>
                      {row.prompt}
                    </summary>
                    <p>Your answer: {row.options[answers[i]!]}</p>
                    {!right && (
                      <p>Correct answer: {row.options[row.correct]}</p>
                    )}
                    <p>{row.why}</p>
                  </details>
                );
              })}
            </div>
          </>
        ) : (
          <>
            <div className="session-top">
              <span className="kind-label">
                {set.name}
                {attempt.review ? " · Review" : ""}
              </span>
              <button className="light-button" onClick={leave}>
                Save & exit
              </button>
            </div>
            <div
              className="question-progress"
              role="progressbar"
              aria-label="Questions checked"
              aria-valuemin={0}
              aria-valuemax={order.length}
              aria-valuenow={answers.filter((a) => a !== null).length}
            >
              {order.map((n, i) => (
                <i
                  key={n}
                  data-state={
                    answers[i] !== null
                      ? "done"
                      : i === at
                        ? "current"
                        : "future"
                  }
                />
              ))}
            </div>
            <small className="question-number">
              Question {at + 1} of {order.length}
            </small>
            <h1 tabIndex={-1} ref={questionTitle}>
              {q.prompt}
            </h1>
            {graph && <Graph graph={graph} />}
            <fieldset className="answer-options">
              <legend>Choose one answer</legend>
              {q.options.map((answer, i) => (
                <label
                  key={answer}
                  data-state={
                    checked && i === q.correct
                      ? "right"
                      : checked && i === answers[at]
                        ? "wrong"
                        : choice === i
                          ? "selected"
                          : "plain"
                  }
                >
                  <input
                    type="radio"
                    name="practice-answer"
                    checked={(checked ? answers[at] : choice) === i}
                    disabled={checked}
                    onChange={() => patch({ choice: i })}
                  />
                  <span>{answer}</span>
                  {checked && i === q.correct && <Check size={16} />}
                </label>
              ))}
            </fieldset>
            {!checked && (
              <button
                className="hint-toggle"
                onClick={() => setHint(!hint)}
                aria-expanded={hint}
              >
                <Lightbulb size={15} />
                {hint ? "Hide hint" : "Show a hint"}
              </button>
            )}
            {hint && !checked && <p className="quiz-hint">{q.hint}</p>}
            {checked && (
              <div
                role="status"
                className={
                  "quiz-feedback " +
                  (answers[at] === q.correct ? "positive" : "revisit")
                }
              >
                <strong>
                  {answers[at] === q.correct
                    ? "That’s right."
                    : "Let’s look at this one."}
                </strong>
                <p>{q.why}</p>
              </div>
            )}
            <footer className="question-footer">
              <button
                className="back-link"
                disabled={at === 0}
                onClick={() => {
                  setHint(false);
                  patch({ at: at - 1, choice: answers[at - 1] });
                }}
              >
                <ArrowLeft size={15} />
                Back
              </button>
              {checked ? (
                <button className="ink-button" onClick={advance}>
                  {at + 1 === order.length ? "See results" : "Next question"}
                  <ArrowRight size={15} />
                </button>
              ) : (
                <button
                  className="ink-button"
                  disabled={choice === null}
                  onClick={() =>
                    patch({
                      answers: answers.map((v, i) => (i === at ? choice : v)),
                    })
                  }
                >
                  Check answer
                  <CircleCheck size={15} />
                </button>
              )}
            </footer>
          </>
        )}
      </div>
    </main>
  );
}
