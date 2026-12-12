import {
  TALK_IDLE_MS,
  TALK_PAUSE_MS,
} from "../../packages/protocol/talkTiming.ts";
import { deviceVoices } from "./tutorVoices";
import type { Language } from "../model";
import type { TalkControls, TalkEvents, TalkPhase } from "./liveTalk";

type Result = { isFinal: boolean; 0: { transcript: string } };
interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onstart: (() => void) | null;
  onresult: ((e: { results: ArrayLike<Result> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
}
type BrowserSpeech = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};

// The unsigned sample has no audio server. Use the browser's existing speech
// services and the same sample lessons, with a one-shot example for other browsers.
export class BrowserTalk implements TalkControls {
  private recognition?: Recognition;
  private utterance?: SpeechSynthesisUtterance;
  private revision = 0;
  private listening = false;
  private handsFree = false;
  private draft = "";
  private question = "";
  private speed = 1;
  setSpeed(speed: number) {
    this.speed = speed;
  }
  private timer = 0;
  private idleTimer = 0;
  private pauseTimer = 0;
  private languageTag: string;
  constructor(
    language: Language,
    private ask: (text: string) => Promise<string>,
    private events: TalkEvents,
    private voiceURI: string,
  ) {
    this.languageTag = language === "rw" ? "rw-RW" : "en-US";
  }
  private phase(p: TalkPhase) {
    this.events.phase(p);
  }
  private reset() {
    this.revision++;
    clearTimeout(this.pauseTimer);
    clearTimeout(this.idleTimer);
    clearTimeout(this.timer);
    if (this.recognition) {
      const r = this.recognition;
      this.recognition = undefined;
      r.onstart = r.onend = r.onresult = r.onerror = null;
      try {
        r.abort();
      } catch {
        /* Recognition already ended. */
      }
    }
    if (this.utterance) {
      this.utterance.onend =
        this.utterance.onerror =
        this.utterance.onstart =
        this.utterance.onboundary =
          null;
      this.utterance = undefined;
      window.speechSynthesis?.cancel();
    }
    this.draft = "";
    this.listening = false;
    this.events.level(0);
  }
  async start() {
    this.handsFree = true;
    this.listen();
  }
  private listen() {
    this.reset();
    const browser = window as BrowserSpeech,
      Ctor = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!Ctor) {
      this.stop();
      this.events.error(
        "This browser can preview a voice. For microphone conversations, open the connected tutor or use a browser with speech recognition.",
      );
      return;
    }
    const revision = this.revision,
      r = new Ctor();
    this.recognition = r;
    this.events.error("");
    this.phase("opening");
    r.lang = this.languageTag;
    r.interimResults = true;
    r.continuous = true;
    let previous = "";
    r.onstart = () => {
      if (revision === this.revision) {
        this.listening = true;
        if (!this.draft) {
          this.phase("ready");
          this.idleTimer = window.setTimeout(() => {
            if (revision === this.revision && !this.draft) this.stop();
          }, TALK_IDLE_MS);
        }
      }
    };
    r.onresult = (e) => {
      if (revision !== this.revision) return;
      const parts = Array.from(e.results);
      this.draft = [previous, ...parts.map((p) => p[0].transcript)]
        .join(" ")
        .trim();
      if (this.draft) {
        clearTimeout(this.idleTimer);
        this.phase("hearing");
        this.events.caption(this.draft);
        this.events.level(0.5);
        clearTimeout(this.pauseTimer);
        this.pauseTimer = window.setTimeout(() => {
          if (revision === this.revision) this.sendNow();
        }, TALK_PAUSE_MS);
      }
    };
    r.onend = () => {
      if (revision === this.revision) {
        if (this.draft) {
          // Some recognizers end at a sentence boundary even in continuous mode.
          if (previous === this.draft) return;
          previous = this.draft;
          try {
            r.start();
          } catch {
            /* The pause timer still submits the draft. */
          }
        } else {
          this.stop();
          this.events.error(
            "I didn’t hear a question. Start again when you’re ready.",
          );
        }
      }
    };
    r.onerror = (e) => {
      if (revision !== this.revision) return;
      if (e.error === "no-speech" && this.draft) return;
      this.stop();
      this.events.error(
        e.error === "not-allowed"
          ? "Allow microphone access to use browser voice."
          : e.error === "no-speech"
            ? "I didn’t hear a question. Start again when you’re ready."
            : "Your browser’s speech service could not connect. Preview a voice to check playback.",
      );
    };
    try {
      r.start();
      this.timer = window.setTimeout(() => {
        if (revision === this.revision) {
          if (this.draft) this.sendNow();
          else this.stop();
        }
      }, 45000);
    } catch {
      this.stop();
      this.events.error(
        "Browser voice could not start. Preview a voice to check playback.",
      );
    }
  }
  sendNow() {
    if (this.listening && this.draft) void this.respond(this.draft);
  }
  interrupt() {
    if (this.handsFree) this.listen();
    else this.stop();
  }
  retry() {
    if (this.question) void this.respond(this.question);
  }
  example() {
    this.handsFree = false;
    void this.respond(
      "",
      this.languageTag === "rw-RW"
        ? "Muraho! Reka twigire hamwe. Ni iki ushaka kumenya?"
        : "Hi, I’m your tutor. What would you like to work on today?",
    );
  }
  private async respond(question: string, preview?: string) {
    this.reset();
    const rev = this.revision;
    this.question = question;
    this.events.error("");
    this.events.caption("");
    this.phase("waiting");
    try {
      const answer = preview ?? (await this.ask(question));
      if (rev !== this.revision) return;
      this.events.caption(answer);
      if (!preview) {
        this.events.answer(question, answer);
        this.events.lesson?.(answer, true);
      }
      const synth = window.speechSynthesis;
      if (!synth) {
        this.stop();
        this.events.error(
          "Your browser returned the answer as a caption. Audio playback is unavailable.",
        );
        return;
      }
      const u = new SpeechSynthesisUtterance(answer);
      this.utterance = u;
      u.lang = this.languageTag;
      const voices = deviceVoices(synth.getVoices(), this.languageTag);
      const match =
        voices.find((v) => v.voiceURI === this.voiceURI) ?? voices[0];
      if (match) {
        u.voice = match;
        u.lang = match.lang;
      }
      u.rate = this.speed;
      const complete = () => {
        if (rev !== this.revision) return;
        this.utterance = undefined;
        clearTimeout(this.timer);
        this.events.level(0);
        if (this.handsFree) this.listen();
        else this.stop();
      };
      u.onstart = () => {
        if (rev === this.revision) {
          clearTimeout(this.timer);
          this.phase("speaking");
          this.events.level(0.38);
          this.timer = window.setTimeout(() => {
            if (rev === this.revision) {
              this.stop();
              this.events.error(
                "Playback stopped. Your answer is in the caption.",
              );
            }
          }, 90000 / this.speed);
        }
      };
      u.onboundary = (e) => {
        if (rev === this.revision)
          this.events.level(0.22 + Math.min(0.7, (e.charLength || 3) * 0.07));
      };
      u.onend = complete;
      u.onerror = () => {
        if (rev === this.revision) {
          this.stop();
          this.events.error(
            "This device couldn’t play its system voice. Your answer is in the caption.",
          );
        }
      };
      this.timer = window.setTimeout(() => {
        if (rev === this.revision) {
          this.stop();
          this.events.error(
            "The system voice didn’t start. Your answer is in the caption.",
          );
        }
      }, 4500);
      synth.speak(u);
    } catch {
      if (rev === this.revision) {
        this.reset();
        this.phase("failed");
        this.events.error("The tutor could not answer. Retry or speak again.");
      }
    }
  }
  stop() {
    this.handsFree = false;
    this.reset();
    this.phase("idle");
  }
}
