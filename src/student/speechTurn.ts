import { wavBuffer } from "./recordVoice";
export const FRAME_MS = 20;
const PRE_ROLL = 9;
const TAIL = 4;
const MAX_FRAMES = 43_000 / FRAME_MS;

export type Detection = {
  started?: boolean;
  audio?: Int16Array[];
  volume: number;
};

export class SpeechTurn {
  private preRoll: Int16Array[] = [];
  private frames: Int16Array[] = [];
  private onset = 0;
  private quiet = 0;
  private floor = 0.003;
  private startupFrames = 0;

  get speaking() {
    return this.frames.length > 0;
  }

  reset() {
    this.preRoll = [];
    this.frames = [];
    this.onset = 0;
    this.quiet = 0;
  }

  finish(): Int16Array[] | undefined {
    const frames = this.frames.slice(
      0,
      this.frames.length - Math.max(0, this.quiet - TAIL),
    );
    this.reset();
    return frames.length ? frames : undefined;
  }

  push(frame: Int16Array, tutorSpeaking: boolean): Detection {
    let energy = 0;
    for (const value of frame) energy += value * value;
    const rms = Math.sqrt(energy / frame.length) / 32768;
    const volume = Math.min(1, rms * 8);
    if (this.startupFrames++ < 8 && rms < 0.022)
      this.floor += (rms - this.floor) * 0.4;
    const gate = Math.max(
      tutorSpeaking ? 0.032 : 0.009,
      this.floor * (tutorSpeaking ? 4 : 2.8),
    );
    const voiced = rms >= (this.speaking ? gate * 0.66 : gate);
    if (!this.speaking) {
      if (!voiced) this.floor += 0.035 * (Math.min(rms, 0.025) - this.floor);
      this.preRoll.push(frame);
      if (this.preRoll.length > PRE_ROLL) this.preRoll.shift();
      this.onset = voiced ? this.onset + 1 : 0;
      if (this.onset < (tutorSpeaking ? 7 : 3)) return { volume };
      this.frames = this.preRoll;
      this.preRoll = [];
      return { started: true, volume };
    }
    this.frames.push(frame);
    this.quiet = voiced ? 0 : this.quiet + 1;
    // Leave a little more thinking time within a long explanation.
    const pause = this.frames.length * FRAME_MS > 4500 ? 620 : 460;
    if (this.quiet * FRAME_MS >= pause || this.frames.length >= MAX_FRAMES) {
      return { audio: this.finish(), volume };
    }
    return { volume };
  }
}

export function encodeTurn(frames: readonly Int16Array[]): string {
  const length = frames.reduce((n, frame) => n + frame.length, 0);
  const bytes = wavBuffer(length, 16000);
  const view = new DataView(bytes.buffer);
  let offset = 44;
  for (const frame of frames)
    for (const sample of frame) {
      view.setInt16(offset, sample, true);
      offset += 2;
    }
  let raw = "";
  for (let i = 0; i < bytes.length; i += 8192)
    raw += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(raw);
}
