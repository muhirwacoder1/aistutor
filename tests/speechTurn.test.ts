import { describe, expect, it } from "vitest";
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
  it("submits after a short pause, preserving the first syllable and trimming trailing silence", () => {
    const turn = new SpeechTurn();
    feed(turn, 40, 0);
    expect(feed(turn, 32, 3500).filter((e) => e.started)).toHaveLength(1);
    const pause = feed(turn, 23, 0);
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
  it("allows a longer pause within a sustained explanation", () => {
    const turn = new SpeechTurn();
    feed(turn, 15, 0);
    feed(turn, 250, 6000);
    expect(feed(turn, 25, 0).some((e) => e.audio)).toBe(false);
    feed(turn, 20, 6000);
    expect(feed(turn, 31, 0).at(-1)?.audio).toBeDefined();
    expect(FRAME_MS).toBe(20);
  });
});
