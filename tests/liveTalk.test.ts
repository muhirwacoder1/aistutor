import { afterEach, expect, it, vi } from "vitest";
import { LiveTalk } from "../src/student/liveTalk";

afterEach(() => vi.unstubAllGlobals());

it("protects pending answers, recovers suspended playback and replays without a second request", async () => {
  const node = { connect: vi.fn(), disconnect: vi.fn() };
  const port = { close: vi.fn(), onmessage: (_: { data: Int16Array }) => {} };
  const source = { ...node, start: vi.fn(), stop: vi.fn(), onended: () => {} };
  const context = {
    state: "suspended",
    currentTime: 0,
    resume: vi
      .fn()
      .mockImplementationOnce(() => new Promise(() => {}))
      .mockImplementation(async () => {
        context.state = "running";
      }),
    audioWorklet: { addModule: vi.fn() },
    createGain: () => ({ ...node, gain: { value: 1 } }),
    createMediaStreamSource: () => node,
    createBuffer: () => ({
      duration: 0.01,
      getChannelData: () => new Float32Array(2),
    }),
    createBufferSource: () => source,
    close: async () => {},
  };
  const media = {
    play: vi.fn(async () => {}),
    pause: vi.fn(),
    src: "",
    onended: () => {},
  };
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal(
    "AudioContext",
    class {
      constructor() {
        return context;
      }
    },
  );
  vi.stubGlobal(
    "AudioWorkletNode",
    class {
      constructor() {
        return { ...node, port };
      }
    },
  );
  vi.stubGlobal(
    "Audio",
    class {
      constructor() {
        return media;
      }
    },
  );
  const mic = {
    getAudioTracks: () => [{ getSettings: () => ({ echoCancellation: true }) }],
    getTracks: () => [],
  };
  vi.stubGlobal("navigator", {
    mediaDevices: { getUserMedia: async () => mic },
  });
  const events = {
    phase: vi.fn(),
    blocked: vi.fn(),
    replayable: vi.fn(),
    level: vi.fn(),
    error: vi.fn(),
    caption: vi.fn(),
    answer: vi.fn(),
  };
  let resolve!: (response: Response) => void;
  const ask = vi.fn(
    (_: string, signal: AbortSignal) =>
      new Promise<Response>((r) => {
        resolve = r;
      }),
  );
  const session = new LiveTalk(ask, events);
  const feed = (level: number) => {
    for (let i = 0; i < 25; i++)
      port.onmessage({ data: new Int16Array(320).fill(level) });
  };
  try {
    await session.start(true);
    expect(events.blocked).toHaveBeenLastCalledWith(true);
    session.enableSound();
    await vi.waitFor(() =>
      expect(events.blocked).toHaveBeenLastCalledWith(false),
    );
    feed(1200);
    session.setHandsFree(false);
    feed(5000);
    expect(ask.mock.calls[0][1].aborted).toBe(false);
    resolve(
      new Response(
        'data: {"choices":[{"delta":{"audio":{"data":"AQIDBA==","transcript":"Hi"}}}]}\n\ndata: [DONE]\n\n',
        { headers: { "content-type": "text/event-stream" } },
      ),
    );
    await vi.waitFor(() => expect(source.start).toHaveBeenCalled());
    vi.useFakeTimers();
    vi.advanceTimersByTime(20000);
    expect(events.phase).toHaveBeenLastCalledWith("speaking");
    expect(source.stop).not.toHaveBeenCalled();
    source.onended();
    vi.useRealTimers();
    expect(events.replayable).toHaveBeenLastCalledWith(true);
    session.setSpeed(0.75);
    session.replay();
    expect(media).toMatchObject({ playbackRate: 0.75, preservesPitch: true });
    expect(media.play).toHaveBeenCalledOnce();
    const wav = await (await fetch(media.src)).arrayBuffer();
    expect(new DataView(wav).getUint32(24, true)).toBe(24000);
    expect([...new Uint8Array(wav, 44)]).toEqual([1, 2, 3, 4]);
    vi.useFakeTimers();
    media.onended();
    expect(events.phase).toHaveBeenLastCalledWith("ready");
    expect(ask).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(9999);
    expect(events.phase).toHaveBeenLastCalledWith("ready");
    vi.advanceTimersByTime(1);
    expect(events.phase).toHaveBeenLastCalledWith("idle");
  } finally {
    session.stop();
    vi.useRealTimers();
  }
});
