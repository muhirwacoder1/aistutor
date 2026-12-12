import { it, expect, vi } from "vitest";
import { BrowserTalk } from "../src/student/browserTalk";

it("combines final recognition segments separated by a thinking pause", async () => {
  vi.useFakeTimers();
  const recognizer = {
    start: vi.fn(),
    abort: vi.fn(),
    onstart: vi.fn(),
    onresult: vi.fn(),
    onend: vi.fn(),
  };
  vi.stubGlobal("window", {
    setTimeout,
    SpeechRecognition: class {
      constructor() {
        return recognizer;
      }
    },
  });
  const ask = vi.fn(() => new Promise<string>(() => {}));
  const talk = new BrowserTalk(
    "en",
    ask,
    {
      phase: vi.fn(),
      level: vi.fn(),
      answer: vi.fn(),
      error: vi.fn(),
      caption: vi.fn(),
    },
    "",
  );
  try {
    await talk.start();
    recognizer.onstart();
    const say = (transcript: string) =>
      recognizer.onresult({ results: [{ 0: { transcript }, isFinal: true }] });
    say("How do");
    recognizer.onend();
    recognizer.onstart();
    vi.advanceTimersByTime(3500);
    say("plants grow?");
    vi.advanceTimersByTime(3999);
    expect(ask).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(ask).toHaveBeenCalledExactlyOnceWith("How do plants grow?");
  } finally {
    talk.stop();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});
