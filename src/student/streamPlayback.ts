import { SpeechTempo } from "./speechTempo";

// A bounded queue on the browser's audio clock, independent of network speed.
export class StreamPlayback {
  private nextStart = 0;
  private sources = new Set<AudioBufferSourceNode>();
  private tempo = new SpeechTempo();
  private final = false;
  private active = false;
  speed = 1;

  constructor(
    private context: AudioContext,
    private output: AudioNode,
    private onPlaying: (playing: boolean) => void,
  ) {}

  append(packet: Uint8Array, rate = 24000) {
    if (rate !== 24000) throw Error("Expected 24 kHz tutor audio.");
    this.tempo.append(packet);
    this.pump();
  }

  finish() {
    this.final = true;
    this.pump();
  }

  private pump() {
    while (this.sources.size < 3) {
      const samples = this.tempo.read(this.speed, this.final);
      if (!samples?.length) break;
      const buffer = this.context.createBuffer(1, samples.length, 24000);
      buffer.getChannelData(0).set(samples);
      const source = this.context.createBufferSource();
      source.buffer = buffer;
      source.connect(this.output);
      this.sources.add(source);
      source.onended = () => {
        source.disconnect();
        this.sources.delete(source);
        this.pump();
      };
      const now = this.context.currentTime;
      const start = this.nextStart > now ? this.nextStart : now + 0.012;
      this.nextStart = start + buffer.duration;
      source.start(start);
    }
    const playing = this.sources.size > 0;
    if (playing !== this.active) {
      this.active = playing;
      this.onPlaying(playing);
    }
  }

  clear() {
    for (const source of this.sources) {
      source.onended = null;
      source.stop();
      source.disconnect();
    }
    this.sources.clear();
    this.tempo.clear();
    this.nextStart = 0;
    if (this.active) this.onPlaying(false);
    this.active = false;
  }
}
