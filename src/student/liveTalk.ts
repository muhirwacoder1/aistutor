import { TALK_IDLE_MS } from "../../packages/protocol/talkTiming";
import { talkModule } from "./talkEngine";
import { wavBuffer } from "./recordVoice";
import { playVoiceResponse } from "./audioTurn";
import { encodeTurn, SpeechTurn } from "./speechTurn";
import { StreamPlayback } from "./streamPlayback";

export type TalkPhase =
  "idle" | "opening" | "ready" | "hearing" | "waiting" | "speaking" | "failed";
export type TalkEvents = {
  lesson?: (text: string, complete: boolean) => void;
  blocked?: (blocked: boolean) => void;
  replayable?: (available: boolean) => void;
  phase: (phase: TalkPhase) => void;
  caption: (text: string) => void;
  level: (volume: number) => void;
  answer: (question: string, answer: string) => void;
  error: (message: string) => void;
};
export type TalkControls = {
  start: () => Promise<void>;
  stop: () => void;
  interrupt: () => void;
  sendNow: () => void;
  retry: () => void;
  setSpeed: (speed: number) => void;
};

type Ask = (wav: string, signal: AbortSignal) => Promise<Response>;
const captureUrl = "/talk-capture.js";
const openMicrophone = () =>
  navigator.mediaDevices.getUserMedia({
    audio: {
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: false,
    },
    video: false,
  });

export class LiveTalk implements TalkControls {
  private closed = false;
  private phase: TalkPhase = "idle";
  private mic?: MediaStream;
  private ctx?: AudioContext;
  private capture?: AudioNode;
  private input?: MediaStreamAudioSourceNode;
  private gain?: GainNode;
  private player?: StreamPlayback;
  private request?: AbortController;
  private detector = new SpeechTurn();
  private lastWav = "";
  private idleTimer = 0;
  private watchdog = 0;
  private lastMeter = 0;
  private echoUntil = 0;
  private speed = 1;
  private handsFree = true;
  private replayBlob?: Blob;
  private media?: HTMLAudioElement;
  private canInterrupt = true;
  private partial = "";
  private heardReply = false;

  constructor(
    private ask: Ask,
    private events: TalkEvents,
    private getMic = openMicrophone,
  ) {}
  private enter(phase: TalkPhase) {
    if (this.phase === phase) return;
    this.phase = phase;
    this.events.phase(phase);
    if (phase === "ready" || phase === "failed") {
      clearTimeout(this.idleTimer);
      this.idleTimer = window.setTimeout(() => {
        if (
          this.closed ||
          this.phase !== phase ||
          this.request ||
          this.media ||
          this.player
        )
          return;
        this.stop();
        this.events.error(
          "The conversation ended after 10 seconds of silence.",
        );
      }, TALK_IDLE_MS);
    } else clearTimeout(this.idleTimer);
  }
  setSpeed(speed: number) {
    this.speed = speed;
    if (this.player) this.player.speed = speed;
    if (this.media) this.media.playbackRate = speed;
  }
  setHandsFree(enabled: boolean) {
    this.handsFree = enabled;
    if (this.phase === "waiting" || this.phase === "speaking")
      this.detector.reset();
  }

  enableSound() {
    const audio = this.ctx;
    if (!audio || this.closed) return;
    void audio
      .resume()
      .then(() => {
        if (!this.closed) this.events.blocked?.(audio.state !== "running");
      })
      .catch(() => {
        if (!this.closed) this.events.blocked?.(true);
      });
  }

  private clearMedia() {
    if (!this.media) return;
    this.media.onended = this.media.onerror = null;
    this.media.pause();
    URL.revokeObjectURL(this.media.src);
    this.media = undefined;
  }

  replay() {
    if (this.closed || this.phase !== "ready" || !this.replayBlob) return;
    const media = new Audio();
    this.media = media;
    this.detector.reset();
    this.enter("speaking");
    this.events.error("");
    const done = (failed: boolean) => {
      if (this.media !== media) return;
      this.clearMedia();
      this.echoUntil = performance.now() + 250;
      this.enter("ready");
      if (failed)
        this.events.error(
          "Playback failed. Check your media output and try again.",
        );
    };
    media.onended = () => done(false);
    media.onerror = () => done(true);
    media.src = URL.createObjectURL(this.replayBlob);
    media.preservesPitch = true;
    media.playbackRate = this.speed;
    void media.play().catch(() => done(true));
  }

  async start(greet = false) {
    this.enter("opening");
    this.idleTimer = window.setTimeout(
      () =>
        this.failSession(
          "The microphone took too long to open. Check browser permissions and start again.",
        ),
      30000,
    );
    try {
      if (!navigator.mediaDevices?.getUserMedia)
        throw Error("Microphone access requires a secure browser page.");
      const audio = new AudioContext({ latencyHint: "interactive" });
      this.ctx = audio;
      // Ask for permission, unlock the speakers and load the tiny capture module concurrently.
      const microphone = this.getMic().then((mic) => {
        if (this.closed) {
          mic.getTracks().forEach((t) => t.stop());
          return;
        }
        this.mic = mic;
      });
      // A blocked resume may stay pending until the next tap.
      audio.onstatechange = () => {
        if (!this.closed) this.events.blocked?.(audio.state !== "running");
      };
      this.enableSound();
      await Promise.all([microphone, this.makeCapture(audio)]);
      if (this.closed) return;
      const mic = this.mic!,
        track = mic.getAudioTracks()[0];
      if (!track || track.readyState === "ended")
        throw Error("The microphone disconnected.");
      this.canInterrupt = track.getSettings().echoCancellation !== false;
      track.onended = () =>
        this.failSession(
          "The microphone disconnected. Choose a microphone and start again.",
        );
      this.events.blocked?.(audio.state !== "running");
      this.input = audio.createMediaStreamSource(mic);
      this.gain = audio.createGain();
      this.gain.gain.value = 0;
      this.input.connect(this.capture!);
      this.capture!.connect(this.gain);
      this.gain.connect(audio.destination);
      if (greet) this.submit("");
      else this.enter("ready");
    } catch (e) {
      if (this.closed) return;
      this.failSession(
        e instanceof DOMException && e.name === "NotAllowedError"
          ? "Allow microphone access in your browser to start Talk."
          : e instanceof DOMException && e.name === "NotFoundError"
            ? "No microphone was found on this device."
            : e instanceof Error
              ? e.message
              : "The microphone could not start.",
      );
    }
  }

  private async makeCapture(audio: AudioContext) {
    if (audio.audioWorklet && typeof AudioWorkletNode !== "undefined") {
      try {
        await audio.audioWorklet.addModule(captureUrl);
        if (this.closed) return;
        const worklet = new AudioWorkletNode(audio, "tr-talk-capture", {
          channelCount: 1,
          channelCountMode: "explicit",
          processorOptions: { module: talkModule() },
        });
        worklet.port.onmessage = ({ data }: { data: Int16Array }) =>
          this.frame(data);
        worklet.onprocessorerror = () =>
          this.failSession(
            "Audio capture stopped. Start the conversation again.",
          );
        this.capture = worklet;
        return;
      } catch {
        if (this.closed) return;
      }
    }
    // Some managed school browsers disable AudioWorklet. The same small PCM
    // converter can consume Web Audio callbacks without a codec or model download.
    const { TalkFrames } = await import(/* @vite-ignore */ captureUrl);
    if (this.closed) return;
    const frames = new TalkFrames(
      audio.sampleRate,
      (packet: Int16Array) => this.frame(packet),
      talkModule(),
    );
    const processor = audio.createScriptProcessor(1024, 1, 1);
    processor.onaudioprocess = (e) =>
      frames.push(e.inputBuffer.getChannelData(0));
    this.capture = processor;
  }

  private frame(data: Int16Array) {
    if (this.closed || this.phase === "opening") return;
    const now = performance.now();
    const replying = this.phase === "waiting" || this.phase === "speaking";
    if (
      this.media ||
      now < this.echoUntil ||
      (replying && (!this.canInterrupt || !this.handsFree))
    )
      return;
    const result = this.detector.push(data, replying);
    if (result.started) {
      this.keepInterruptedAnswer();
      this.cancelReply();
      this.lastWav = "";
      this.events.caption("");
      this.events.error("");
      this.enter("hearing");
    }
    if (this.phase === "hearing" && now - this.lastMeter >= 80) {
      this.lastMeter = now;
      this.events.level(result.volume);
    }
    if (result.audio) this.submit(encodeTurn(result.audio));
  }
  sendNow() {
    const audio = this.detector.finish();
    if (audio) this.submit(encodeTurn(audio));
  }
  interrupt() {
    if (this.closed) return;
    this.keepInterruptedAnswer();
    this.cancelReply();
    this.detector.reset();
    this.echoUntil = performance.now() + 60;
    this.lastWav = "";
    this.events.level(0);
    this.events.error("");
    this.enter("ready");
  }
  retry() {
    if (this.phase === "failed" && this.lastWav) this.submit(this.lastWav);
  }
  private keepInterruptedAnswer() {
    if (this.lastWav && this.heardReply && this.partial.trim())
      this.events.answer("Voice question", this.partial.trim() + " …");
    this.partial = "";
    this.heardReply = false;
  }
  private cancelReply() {
    this.clearMedia();
    clearTimeout(this.watchdog);
    this.request?.abort();
    this.request = undefined;
    this.player?.clear();
    this.player = undefined;
    this.partial = "";
    this.heardReply = false;
  }
  private submit(wav: string) {
    this.cancelReply();
    this.replayBlob = undefined;
    this.events.replayable?.(false);
    this.lastWav = wav;
    this.events.caption("");
    this.events.error("");
    this.events.level(0);
    this.enter("waiting");
    const controller = new AbortController();
    this.request = controller;
    void this.receive(wav, controller);
  }
  private async receive(wav: string, controller: AbortController) {
    const audio = this.ctx!;
    const current = () => !this.closed && this.request === controller;
    let streamed = false,
      playing = false,
      completed = false,
      failure = "",
      answer = "";
    // Keep only the current reply in memory for native media playback.
    const packets: Uint8Array[] = [];
    let size = 0;
    const finish = () => {
      if (!current() || !completed || playing) return;
      if (failure) {
        this.cancelReply();
        this.events.level(0);
        this.enter(wav ? "failed" : "ready");
        this.events.error(failure);
        return;
      }
      if (size >= 2 && size % 2 === 0 && packets.length) {
        const bytes = wavBuffer(size / 2, 24000);
        let offset = 44;
        for (const packet of packets) {
          bytes.set(packet, offset);
          offset += packet.length;
        }
        packets.length = 0;
        this.replayBlob = new Blob([bytes], { type: "audio/wav" });
        this.events.replayable?.(true);
      }
      if (wav && answer) this.events.answer("Voice question", answer);
      this.cancelReply();
      this.lastWav = "";
      this.detector.reset();
      this.echoUntil = performance.now() + 220;
      this.events.level(0);
      this.enter("ready");
    };
    // End-of-stream and end-of-playback are independent. A provider
    // error must not discard sound that has already arrived.
    const drain = (reason = "") => {
      if (!current() || completed) return;
      clearTimeout(this.watchdog);
      failure = reason;
      player.finish();
      completed = true;
      finish();
    };
    const timeout = () => {
      if (!current() || playing || completed) return;
      drain(
        "The voice service took too long. Retry this question or speak again.",
      );
    };
    const arm = () => {
      clearTimeout(this.watchdog);
      if (playing || completed) return;
      this.watchdog = window.setTimeout(timeout, streamed ? 16000 : 25000);
    };
    const player = new StreamPlayback(audio, audio.destination, (active) => {
      if (!current()) return;
      playing = active;
      arm();
      if (active) {
        if (this.phase !== "speaking") {
          this.detector.reset();
          this.echoUntil = performance.now() + 100;
        }
        this.heardReply = true;
        this.enter("speaking");
      } else finish();
    });
    player.speed = this.speed;
    this.player = player;
    arm();
    try {
      const response = await this.ask(wav, controller.signal);
      if (!current()) {
        await response.body?.cancel();
        return;
      }
      answer = await playVoiceResponse(
        response,
        (bytes) => {
          if (!current()) return;
          streamed = true;
          arm();
          size += bytes.length;
          if (size <= 8 * 1024 * 1024) packets.push(bytes);
          else packets.length = 0;
          player.append(bytes, 24000);
          const now = performance.now();
          if (now - this.lastMeter >= 80) {
            let energy = 0,
              count = 0;
            for (let i = 0; i + 1 < bytes.length; i += 16) {
              let v = bytes[i] | (bytes[i + 1] << 8);
              if (v >= 32768) v -= 65536;
              energy += (v / 32768) ** 2;
              count++;
            }
            this.lastMeter = now;
            this.events.level(
              Math.min(1, Math.sqrt(energy / (count || 1)) * 8),
            );
          }
        },
        (text) => {
          if (current()) {
            this.partial = text;
            this.events.caption(text);
            if (wav) this.events.lesson?.(text, false);
          }
        },
      );
      if (current() && wav && answer) this.events.lesson?.(answer, true);
      drain();
    } catch (e) {
      drain(
        e instanceof Error
          ? e.message
          : "The voice reply was interrupted. Try again.",
      );
    }
  }
  private failSession(message: string) {
    this.stop();
    this.events.error(message);
  }
  stop() {
    if (this.closed) return;
    this.closed = true;
    this.replayBlob = undefined;
    this.events.blocked?.(false);
    this.events.replayable?.(false);
    this.cancelReply();
    clearTimeout(this.idleTimer);
    this.detector.reset();
    this.lastWav = "";
    if (this.capture && "port" in this.capture) {
      const worklet = this.capture as AudioWorkletNode;
      worklet.port.onmessage = null;
      worklet.port.close();
    } else if (this.capture) {
      (this.capture as ScriptProcessorNode).onaudioprocess = null;
    }
    this.mic?.getTracks().forEach((track) => {
      track.onended = null;
      track.stop();
    });
    this.input?.disconnect();
    this.capture?.disconnect();
    this.gain?.disconnect();
    if (this.ctx) {
      this.ctx.onstatechange = null;
      void this.ctx.close().catch(() => {});
    }
    this.events.level(0);
    this.enter("idle");
  }
}
