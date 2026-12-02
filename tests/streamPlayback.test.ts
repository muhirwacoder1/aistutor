import { expect, it, vi } from "vitest";
import { StreamPlayback } from "../src/student/streamPlayback";

it("starts on the first samples, joins split PCM samples, and flushes queued speech on interruption", () => {
  const buffers: Float32Array[] = [];
  const sources: {start:ReturnType<typeof vi.fn>; stop:ReturnType<typeof vi.fn>}[] = [];
  const ctx = {
    currentTime: 1,
    createBuffer: (_channels:number, count:number, rate:number) => {
      const samples = new Float32Array(count);
      buffers.push(samples);
      return {getChannelData: () => samples, duration: count / rate};
    },
    createBufferSource: () => {
      const source = {start:vi.fn(),stop:vi.fn(),connect:vi.fn(),disconnect:vi.fn()};
      sources.push(source);
      return source;
    },
  };
  const activity = vi.fn();
  const playback = new StreamPlayback(ctx as unknown as AudioContext, {} as AudioNode, activity);
  playback.append(Uint8Array.of(0,128,255),24000);
  expect(sources[0].start).toHaveBeenCalledTimes(1);
  playback.append(Uint8Array.of(127),24000);
  expect(buffers.map(samples => samples[0])).toEqual([-1,32767/32768]);
  playback.clear();
  expect(sources.every(source=>source.stop.mock.calls.length===1)).toBe(true);
  expect(activity.mock.calls).toEqual([[true],[false]]);
});
