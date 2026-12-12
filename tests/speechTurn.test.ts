import * as engine from "../src/student/talkEngine";
import { describe, expect, it, vi } from "vitest";
import { SpeechTurn, encodeTurn, FRAME_MS } from "../src/student/speechTurn";

const frame = (amplitude: number) => new Int16Array(320).fill(amplitude);
function feed(
  turn: SpeechTurn,
  count: number,
  amplitude: number,
  reply = false,
) {
  return Array.from({ length: count }, () =>
    turn.push(frame(amplitude), reply),
  );
}
describe("live microphone turns", () => {
  it("submits after four seconds, preserving the first syllable and trimming trailing silence", () => {
    const turn = new SpeechTurn();
    feed(turn, 40, 0);
    expect(feed(turn, 32, 3500).filter((e) => e.started)).toHaveLength(1);
    const pause = feed(turn, 200, 0);
    expect(pause.slice(0, -1).some((e) => e.audio)).toBe(false);
    const audio = pause.at(-1)!.audio!;
    expect(audio.filter((data) => data[0] === 3500)).toHaveLength(32);
    expect(audio.at(-5)![0]).toBe(3500);
    const bytes = Uint8Array.from(atob(encodeTurn(audio)), (c) =>
      c.charCodeAt(0),
    );
    const header = new DataView(bytes.buffer);
    expect(header.getUint32(24, true)).toBe(16000);
    expect(header.getUint32(40, true)).toBe(audio.length * 640);
    expect(turn.finish()).toBeUndefined();
    expect(feed(turn, 500, 0).some((e) => e.started || e.audio)).toBe(false);
  });
  it("waits for four seconds in the JS fallback and allows early Send now", () => {
    const mock = vi.spyOn(engine, "createGate").mockReturnValue(undefined);
    const turn = new SpeechTurn();
    mock.mockRestore();
    feed(turn, 28, 4200);
    expect(feed(turn, 199, 0).some((e) => e.audio)).toBe(false);
    expect(turn.push(frame(0), false).audio).toBeDefined();
    feed(turn, 14, 4200);
    expect(turn.finish()).toBeDefined();
    expect(feed(turn, 200, 0).some((e) => e.audio)).toBe(false);
  });
  it("ignores steady low background sound and requires sustained speech for interruption", () => {
    const turn = new SpeechTurn();
    expect(feed(turn, 100, 360).some((e) => e.started || e.audio)).toBe(false);
    feed(turn, 30, 0);
    expect(feed(turn, 70, 440).some((e) => e.started)).toBe(false);
    feed(turn, 40, 0);
    expect(feed(turn, 60, 1200, true).some((e) => e.started)).toBe(false);
    expect(feed(turn, 10, 3800, true).some((e) => e.started)).toBe(false);
    expect(turn.push(frame(3800), true).started).toBe(true);
    expect(turn.finish()).toBeDefined();
  });
  it("keeps both sides of a 3.98 second pause in one question", () => {
    const turn = new SpeechTurn();
    feed(turn, 15, 0);
    feed(turn, 250, 6000);
    expect(feed(turn, 199, 0).some((e) => e.audio)).toBe(false);
    feed(turn, 20, 4500);
    expect(feed(turn, 199, 0).some((e) => e.audio)).toBe(false);
    const audio = turn.push(frame(0), false).audio!;
    expect(audio.filter((f) => f[0] === 6000)).toHaveLength(250);
    expect(audio.filter((f) => f[0] === 4500)).toHaveLength(20);
    expect(FRAME_MS).toBe(20);
  });
});
