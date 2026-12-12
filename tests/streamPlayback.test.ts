import { expect, it, vi } from "vitest";
import { StreamPlayback } from "../src/student/streamPlayback";

it("starts on the first samples, joins split PCM samples, and flushes queued speech on interruption", () => {
  const buffers: Float32Array[] = [];
  const sources: {
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
  }[] = [];
  const ctx = {
    currentTime: 1,
    createBuffer: (_channels: number, count: number, rate: number) => {
      const samples = new Float32Array(count);
      buffers.push(samples);
      return { getChannelData: () => samples, duration: count / rate };
    },
    createBufferSource: () => {
      const source = {
        start: vi.fn(),
        stop: vi.fn(),
        connect: vi.fn(),
        disconnect: vi.fn(),
      };
      sources.push(source);
      return source;
    },
  };
  const activity = vi.fn();
  const playback = new StreamPlayback(
    ctx as unknown as AudioContext,
    {} as AudioNode,
    activity,
  );
  playback.append(Uint8Array.of(0, 128, 255), 24000);
  expect(sources[0].start).toHaveBeenCalledTimes(1);
  playback.append(Uint8Array.of(127), 24000);
  expect(buffers.map((samples) => samples[0])).toEqual([-1, 32767 / 32768]);
  playback.clear();
  expect(sources.every((source) => source.stop.mock.calls.length === 1)).toBe(
    true,
  );
  expect(activity.mock.calls).toEqual([[true], [false]]);
});

import { SpeechTempo } from "../src/student/speechTempo";

it.each([0.75, 0.9, 1, 1.15, 1.25])(
  "changes duration while keeping the pitch at %sx",
  (speed) => {
    const engine = new SpeechTempo();
    const tone = Int16Array.from({ length: 24000 * 3 }, (_, n) =>
      Math.round(12000 * Math.sin((n * 2 * Math.PI * 213) / 24000)),
    );
    const pcm = new Uint8Array(tone.buffer);
    let count = 0,
      cycles = 0,
      last = 0;
    function read(final: boolean) {
      for (
        let data = engine.read(speed, final);
        data;
        data = engine.read(speed, final)
      ) {
        for (const sample of data) {
          if (last <= 0 && sample > 0) cycles++;
          last = sample;
          count++;
        }
      }
    }
    for (let i = 0; i < pcm.length; i += 3503) {
      engine.append(pcm.subarray(i, i + 3503));
      read(false);
    }
    read(true);
    expect(Math.abs(count / 24000 - 3 / speed)).toBeLessThan(0.03);
    expect(Math.abs((cycles * 24000) / count - 213)).toBeLessThan(1);
  },
);
