import { WorkedLesson } from "./WorkedLesson";
import { explainSpeech } from "./lesson";
import { ListOrdered, PencilRuler } from "lucide-react";
import { RealtimeTalk } from "./realtimeTalk";
import { useEffect, useRef, useState } from "react";
import { greetingText, playGreeting } from "./greeting";
import { VoiceField } from "./VoiceField";
import { deviceVoices, tutorVoices } from "./tutorVoices";
import {
  Gauge,
  AudioLines,
  ChevronDown,
  Captions,
  Play,
  CornerDownLeft,
  Mic,
  PhoneOff,
  RotateCcw,
} from "lucide-react";
import { course, grade, type Language, type Workspace } from "../model";
import { VoiceArt, VoiceWave, type useArtwork } from "./Art";
import { BrowserTalk } from "./browserTalk";
import {
  LiveTalk,
  type TalkControls,
  type TalkPhase,
  type TalkEvents,
} from "./liveTalk";
import { answerMotion, type AnswerCue } from "./motion";

type History = { question: string; answer: string };
type Props = {
  entering: { current: boolean };
  workspace: Workspace;
  language: Language;
  art: ReturnType<typeof useArtwork>["art"];
  history: History[];
  onAnswer: (question: string, answer: string) => void;
  disabled: boolean;
};

const speeds = [
  { rate: 0.75, label: "Slow" },
  { rate: 0.9, label: "Gentle" },
  { rate: 1, label: "Normal" },
  { rate: 1.15, label: "Brisk" },
  { rate: 1.25, label: "Fast" },
];
const speedKey = "tr-talk-speed";
const labels: Record<TalkPhase, string> = {
  idle: "What’s on your mind?",
  opening: "Opening the microphone…",
  ready: "I’m listening.",
  hearing: "Go ahead, I’m listening.",
  waiting: "Thinking…",
  speaking: "TR Tutor is speaking.",
  failed: "Let’s try that again.",
};

export function Talk({
  entering,
  workspace,
  language,
  art,
  history,
  onAnswer,
  disabled,
}: Props) {
  const [completeLesson, setCompleteLesson] = useState(false);
  const [lesson, setLesson] = useState("");
  const [building, setBuilding] = useState(false);
  const [spokenOnly, setSpokenOnly] = useState(false);
  const version = useRef(0);
  const notes = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<TalkPhase>("idle"),
    [caption, setCaption] = useState(history.at(-1)?.answer ?? ""),
    [error, setError] = useState(""),
    [level, setLevel] = useState(0);
  const [speed, setSpeed] = useState(() => {
    try {
      const saved = Number(localStorage.getItem(speedKey));
      if (speeds.some((s) => s.rate === saved)) return saved;
    } catch {
      /* Session only. */
    }
    return 0.9;
  });
  const speedRef = useRef(speed);
  const [blocked, setBlocked] = useState(false);
  const [replayable, setReplayable] = useState(false);
  const [handsFree, setHandsFree] = useState(() => {
    try {
      return localStorage.getItem("tr-talk-interrupt") !== "tap";
    } catch {
      return true;
    }
  });
  const [cue, setCue] = useState<AnswerCue>();
  const controls = useRef<TalkControls | null>(null),
    serial = useRef(0);
  const recent = useRef(history);
  useEffect(() => {
    recent.current = history;
  }, [history]);
  const current = useRef({ workspace, language, onAnswer });
  current.current = { workspace, language, onAnswer };
  const sample = workspace.sample && !workspace.askAudio;
  const tag = language === "rw" ? "rw-RW" : "en-US";
  const pref = "tr-talk-" + (sample ? tag : "connected");
  const [choice, choose] = useState(() => {
    try {
      return localStorage.getItem(pref) ?? "";
    } catch {
      return "";
    }
  });
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [captions, showCaptions] = useState(true);
  const [greeting, setGreeting] = useState(false);
  const cancelWelcome = useRef<(() => void) | null>(null);
  const [example, setExample] = useState(false);
  const captionBox = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const el = captionBox.current;
    if (el && phase === "speaking" && !sample) el.scrollTop = el.scrollHeight;
  }, [caption, phase, sample, captions]);
  useEffect(() => {
    if (!sample || !window.speechSynthesis) return;
    const synth = window.speechSynthesis;
    const refresh = () => setVoices(deviceVoices(synth.getVoices(), tag));
    refresh();
    synth.addEventListener("voiceschanged", refresh);
    return () => synth.removeEventListener("voiceschanged", refresh);
  }, [sample, tag]);
  const cloudVoice = tutorVoices.find((v) => v === choice) ?? "coral";
  const options = sample
    ? voices.map((v) => ({ value: v.voiceURI, name: v.name }))
    : tutorVoices.map((v) => ({
        value: v,
        name: v[0].toUpperCase() + v.slice(1),
      }));
  const selected = options.find((o) => o.value === choice) ?? options[0];
  useEffect(() => {
    const stop = endConversation;
    const visibility = () => {
      if (document.hidden) stop();
    };
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", stop);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", stop);
      stop();
      controls.current = null;
    };
  }, [sample]);
  function endConversation() {
    cancelWelcome.current?.();
    cancelWelcome.current = null;
    setGreeting(false);
    controls.current?.stop();
    setPhase("idle");
  }
  function beginListening() {
    cancelWelcome.current?.();
    cancelWelcome.current = null;
    setGreeting(false);
    if (document.hidden) return;
    const session = makeSession();
    if (sample) setCaption(greetingText(language, workspace.firstName));
    void session.start();
  }
  useEffect(() => {
    if (!entering.current || disabled) return;
    entering.current = false;
    if (document.hidden) return;
    if (workspace.askAudio) {
      const session = makeSession();
      if (session instanceof LiveTalk) void session.start(true);
      else void session.start();
      return;
    }
    const welcome = greetingText(language, workspace.firstName);
    setCaption(welcome);
    setPhase("speaking");
    setGreeting(true);
    const start = () => {
      if (!document.hidden) beginListening();
    };
    cancelWelcome.current = playGreeting(
      welcome,
      tag,
      choice,
      start,
      speedRef.current,
    );
  }, [disabled, entering, sample]);
  function makeSession(isExample = false) {
    setExample(isExample);
    controls.current?.stop();
    setError("");
    setCaption("");
    setCue(undefined);
    const events: TalkEvents = {
      lesson: (text, complete) => {
        const id = ++version.current;
        setCompleteLesson(complete);
        setLesson(text);
        setSpokenOnly(false);
        setBuilding(false);
        if (!complete) {
          if (notes.current) notes.current.scrollTop = 0;
          return;
        }
        const request = explainSpeech(
          current.current.workspace,
          current.current.language,
          text,
          recent.current.at(-1)?.answer ?? "",
        );
        if (!request) return;
        setBuilding(true);
        void request
          .then((result) => {
            if (version.current === id && result.text.trim())
              setLesson(result.text);
          })
          .catch(() => {
            if (version.current === id) setSpokenOnly(true);
          })
          .finally(() => {
            if (version.current === id) setBuilding(false);
          });
      },
      blocked: setBlocked,
      replayable: setReplayable,
      phase: (next) => {
        if (isExample && next === "idle") setCaption(caption);
        setPhase(next);
      },
      caption: setCaption,
      level: setLevel,
      error: setError,
      answer: (question, answer) => {
        recent.current = [...recent.current, { question, answer }].slice(-4);
        current.current.onAnswer(question, answer);
        setCue({ turn: ++serial.current, motion: answerMotion(answer) });
      },
    };
    const context = () => ({
      voice: cloudVoice,
      language,
      grade,
      course,
      history: recent.current.map((t) => ({
        question: t.question.slice(0, 500),
        answer: t.answer.slice(0, 1200),
      })),
    });
    const ask = workspace.askAudio;
    const session =
      ask && workspace.realtime && typeof RTCPeerConnection !== "undefined"
        ? new RealtimeTalk(
            (sdp, signal) => ask({ ...context(), sdp }, signal),
            events,
            greetingText(language, workspace.firstName),
          )
        : ask
          ? new LiveTalk(
              (audio, signal) =>
                ask(
                  audio
                    ? { ...context(), audio }
                    : {
                        ...context(),
                        greeting: true,
                        firstName: workspace.firstName?.slice(0, 50),
                      },
                  signal,
                ),
              events,
            )
          : new BrowserTalk(
              language,
              async (text) =>
                (await current.current.workspace.ask(text, language)).text,
              events,
              selected?.value ?? "",
            );
    if (session instanceof LiveTalk) session.setHandsFree(handsFree);
    session.setSpeed(speedRef.current);
    controls.current = session;
    return session;
  }
  const showCaption =
    caption &&
    (captions || error) &&
    (phase !== "idle" ||
      caption !== greetingText(language, workspace.firstName));
  const active = phase !== "idle",
    speaking = phase === "speaking",
    levels = [0.45, 0.78, 1, 0.83, 0.5].map((n) => n * level);
  return (
    <div className="talk-layout">
      <section className="talk-page voice-room" data-state={phase}>
        <header className="voice-header">
          <span>
            All levels{" "}
            {sample
              ? "· Demo"
              : workspace.realtime && typeof RTCPeerConnection !== "undefined"
                ? "· Premium Live"
                : "· Audio Mini"}
          </span>
          <div>
            <label className="voice-picker speed-picker" title="Speech speed">
              <Gauge size={17} />
              <span>{speed}×</span>
              <ChevronDown size={14} />
              <select
                aria-label="Speech speed"
                value={speed}
                onChange={(event) => {
                  const rate = Number(event.target.value);
                  speedRef.current = rate;
                  setSpeed(rate);
                  controls.current?.setSpeed(rate);
                  try {
                    localStorage.setItem(speedKey, String(rate));
                  } catch {
                    /* Session only. */
                  }
                }}
              >
                {speeds.map((s) => (
                  <option key={s.rate} value={s.rate}>
                    {s.label} · {s.rate}×
                  </option>
                ))}
              </select>
            </label>
            <label className="voice-picker">
              <AudioLines size={17} />
              <span>{selected?.name ?? "Device voice"}</span>
              <ChevronDown size={14} />
              <select
                aria-label="Tutor voice"
                disabled={active || !options.length}
                value={selected?.value ?? ""}
                onChange={(e) => {
                  choose(e.target.value);
                  try {
                    localStorage.setItem(pref, e.target.value);
                  } catch {
                    /* Session only. */
                  }
                }}
              >
                {options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.name}
                  </option>
                ))}
              </select>
            </label>
            <button
              aria-label="Show captions"
              title="Show captions"
              aria-pressed={captions}
              onClick={() => showCaptions(!captions)}
            >
              <Captions size={19} />
            </button>
          </div>
        </header>
        <div className="voice-stage">
          <VoiceField level={level} />
          <VoiceArt
            art={art}
            state={
              phase === "ready" || phase === "hearing"
                ? "listening"
                : phase === "waiting"
                  ? "thinking"
                  : phase
            }
            level={level}
            cue={cue}
          />
        </div>
        <div className="talk-foot">
          <h1 aria-live="polite">
            {greeting
              ? language === "rw"
                ? "Muraho!"
                : "Welcome!"
              : phase === "idle" && workspace.firstName
                ? "Hi, " + workspace.firstName + ". What’s on your mind?"
                : labels[phase]}
          </h1>
          {phase === "hearing" && !sample && (
            <p className="talk-guidance">
              {language === "rw"
                ? "Fata umwanya wawe. Ndategereza amasegonda 4."
                : "Take your time. I’ll wait 4 seconds after you pause."}
            </p>
          )}
          {showCaption && (
            <p
              ref={captionBox}
              className="talk-caption"
              aria-label="Conversation caption"
            >
              {caption}
            </p>
          )}
          {error && (
            <p className="talk-caption talk-error" role="status">
              {error}
            </p>
          )}
          {!active && !error && !showCaption && (
            <p className="talk-guidance">
              {sample
                ? "Try a sample lesson with a voice from your device."
                : "Ask a question out loud. Jump in whenever you like."}
            </p>
          )}
          {active && controls.current instanceof LiveTalk && (
            <div className="talk-options">
              <label>
                <input
                  type="checkbox"
                  checked={handsFree}
                  onChange={(event) => {
                    const enabled = event.target.checked;
                    setHandsFree(enabled);
                    if (controls.current instanceof LiveTalk)
                      controls.current.setHandsFree(enabled);
                    try {
                      localStorage.setItem(
                        "tr-talk-interrupt",
                        enabled ? "voice" : "tap",
                      );
                    } catch {
                      /* Private browsing may disable storage. */
                    }
                  }}
                />
                Interrupt by voice
              </label>
              {blocked ? (
                <button
                  className="light-button"
                  onClick={() => {
                    if (controls.current instanceof LiveTalk)
                      controls.current.enableSound();
                  }}
                >
                  Enable sound
                </button>
              ) : (
                replayable &&
                phase === "ready" && (
                  <button
                    className="light-button"
                    onClick={() => {
                      if (controls.current instanceof LiveTalk)
                        controls.current.replay();
                    }}
                  >
                    Replay audio
                  </button>
                )
              )}
            </div>
          )}
          <div className="talk-actions">
            {!active ? (
              <button
                className="talk-control"
                disabled={disabled}
                onClick={beginListening}
              >
                <span className="talk-signal">
                  <VoiceWave
                    corners={art.corners}
                    levels={levels}
                    active={false}
                  />
                </span>
                Resume conversation
              </button>
            ) : (
              <>
                {!example &&
                  (phase === "hearing" ||
                    phase === "waiting" ||
                    speaking ||
                    phase === "failed") && (
                    <button
                      className="light-button"
                      onClick={() =>
                        greeting
                          ? beginListening()
                          : phase === "hearing"
                            ? controls.current?.sendNow()
                            : controls.current?.interrupt()
                      }
                    >
                      {phase === "hearing" ? (
                        <CornerDownLeft size={15} />
                      ) : (
                        <Mic size={15} />
                      )}
                      {greeting
                        ? "Skip greeting"
                        : phase === "hearing"
                          ? "Send now"
                          : phase === "failed"
                            ? "Speak again"
                            : "Interrupt"}
                    </button>
                  )}
                {phase === "failed" && (
                  <button
                    className="light-button"
                    onClick={() => controls.current?.retry()}
                  >
                    <RotateCcw size={15} />
                    Retry question
                  </button>
                )}
                <button className="talk-control" onClick={endConversation}>
                  <span className="talk-signal">
                    {phase === "hearing" || speaking ? (
                      <VoiceWave corners={art.corners} levels={levels} active />
                    ) : (
                      <PhoneOff size={16} />
                    )}
                  </span>
                  {example ? "Stop preview" : "End conversation"}
                </button>
              </>
            )}
            {sample && !active && (
              <button
                className="sample-voice-example"
                disabled={disabled}
                onClick={() => {
                  const session = makeSession(true);
                  if (session instanceof BrowserTalk) session.example();
                }}
              >
                <Play size={14} fill="currentColor" /> Preview voice
              </button>
            )}
          </div>
        </div>
      </section>
      <aside className="lesson-panel" aria-label="Worked solution">
        <header>
          <span>
            <ListOrdered size={19} />
          </span>
          <h2>Step by step</h2>
          {building && <small role="status">Writing steps…</small>}
        </header>
        <div className="lesson-scroll" ref={notes}>
          {lesson ? (
            <>
              {spokenOnly && (
                <p role="status">
                  Showing the spoken explanation. Written steps were
                  unavailable.
                </p>
              )}
              <WorkedLesson
                text={lesson}
                language={language}
                ask={
                  completeLesson && !building ? workspace.askFile : undefined
                }
              />
            </>
          ) : (
            <div className="lesson-empty">
              <PencilRuler size={27} />
              <h3>See how it works</h3>
              <p>
                Ask a question out loud. Follow the steps here while your tutor
                explains.
              </p>
              <div>“How does gravity work?”</div>
              <div>“Can you plot y = x²?”</div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
