import { expect, it } from "vitest";
import { createGate, talkModule } from "../src/student/talkEngine";
// @ts-expect-error The worklet is a plain JS module loaded by the browser.
import { TalkFrames } from "../public/talk-capture.js";

function packets(
  rate: number,
  frequency: number,
  module: WebAssembly.Module | null,
) {
  const result: Int16Array[] = [];
  const frames = new TalkFrames(
    rate,
    (p: Int16Array) => result.push(p),
    module,
  );
  expect(Boolean(frames.wasm)).toBe(Boolean(module));
  const input = Float32Array.from(
    { length: rate },
    (_, i) => 0.1 * Math.sin((2 * Math.PI * frequency * i) / rate),
  );
  for (let offset = 0; offset < rate; offset += 128)
    frames.push(input.subarray(offset, offset + 128));
  expect(result.length).toBe(50);
  return result;
}
it.each([8000, 16000, 44100, 48000])(
  "converts %i Hz to 16 kHz frames and reduces rumble",
  (rate) => {
    const module = talkModule();
    expect(module).toBeTruthy();
    const low = packets(rate, 10, module);
    const speech = packets(rate, 220, module);
    expect(Math.max(...low[20])).toBeLessThan(550);
    expect(Math.max(...speech[20])).toBeGreaterThan(2850);
    expect(Math.max(...packets(rate, 220, null)[20])).toBeGreaterThan(2850);
  },
);
it("keeps independently resettable Rust detectors for each Talk session", () => {
  const a = createGate()!,
    b = createGate()!;
  a.samples.fill(3600);
  for (let i = 0; i < 4; i++) expect(a.gate.detect(0, 0, 200)).toBe(0);
  expect(a.gate.detect(0, 0, 200)).toBe(1);
  expect(b.gate.detect(0, 0, 200)).toBe(0);
  a.gate.reset();
  expect(a.gate.detect(0, 0, 200)).toBe(0);
});
