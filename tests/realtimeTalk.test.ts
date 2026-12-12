import { afterEach, expect, it, vi } from "vitest";
import { RealtimeTalk } from "../src/student/realtimeTalk";
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("keeps one call through a greeting, interruption and follow-up, then releases the mic", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("window", globalThis);
  const stop = vi.fn(),
    close = vi.fn(),
    send = vi.fn();
  const track = { stop };
  const channel = {
    readyState: "open",
    send,
    close: vi.fn(),
    onopen: () => {},
    onmessage: (_event: { data: string }) => {},
  };
  vi.stubGlobal(
    "Audio",
    class {
      pause() {}
    },
  );
  vi.stubGlobal("navigator", {
    mediaDevices: {
      getUserMedia: async () => ({
        getTracks: () => [track],
        getAudioTracks: () => [track],
      }),
    },
  });
  vi.stubGlobal(
    "RTCPeerConnection",
    class {
      createDataChannel() {
        return channel;
      }
      addTrack() {}
      async createOffer() {
        return { sdp: "v=0 offer" };
      }
      async setLocalDescription() {}
      async setRemoteDescription() {
        channel.onopen();
      }
      close = close;
    },
  );
  const negotiate = vi.fn(async () => new Response("v=0 answer"));
  const events = {
    phase: vi.fn(),
    answer: vi.fn(),
    lesson: vi.fn(),
    caption: vi.fn(),
    level: vi.fn(),
    error: vi.fn(),
  };
  const talk = new RealtimeTalk(negotiate, events, "Hey Alex!");
  await talk.start();
  expect(send.mock.calls[0][0]).toContain("Hey Alex!");
  function emit(type: string, data: object = {}) {
    channel.onmessage({ data: JSON.stringify({ type, ...data }) });
  }
  function reply(id: string, delta: string) {
    emit("response.created", { response: { id, metadata: { purpose: id } } });
    emit("output_audio_buffer.started", { response_id: id });
    emit("response.output_audio_transcript.delta", { response_id: id, delta });
  }
  function finish(id: string) {
    emit("response.done", { response: { id, status: "completed" } });
    emit("output_audio_buffer.stopped", { response_id: id });
  }
  reply("welcome", "Hello");
  vi.advanceTimersByTime(11000);
  expect(stop).not.toHaveBeenCalled();
  finish("welcome");
  expect(events.lesson).not.toHaveBeenCalled();
  expect(events.answer).not.toHaveBeenCalled();
  reply("first", "Long answer");
  emit("input_audio_buffer.speech_started");
  finish("first");
  expect(events.phase).toHaveBeenLastCalledWith("hearing");
  emit("input_audio_buffer.speech_stopped");
  reply("second", "Short answer");
  finish("second");
  expect(events.lesson).toHaveBeenLastCalledWith("Short answer", true);
  expect(events.answer).toHaveBeenCalledTimes(1);
  expect(events.answer).toHaveBeenCalledWith("Voice question", "Short answer");
  expect(negotiate).toHaveBeenCalledTimes(1);
  // The provider can finish generating before the device begins output.
  emit("response.created", { response: { id: "late" } });
  vi.advanceTimersByTime(11000);
  expect(stop).not.toHaveBeenCalled();
  emit("response.done", { response: { id: "late", status: "completed" } });
  emit("output_audio_buffer.started", { response_id: "late" });
  talk.setSpeed(0.75);
  expect(send).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(18000);
  expect(stop).not.toHaveBeenCalled();
  emit("output_audio_buffer.stopped", { response_id: "late" });
  expect(JSON.parse(send.mock.calls.at(-1)?.[0])).toMatchObject({
    type: "session.update",
    session: { audio: { output: { speed: 0.75 } } },
  });
  reply("third", "Wait");
  talk.interrupt();
  expect(send.mock.calls.at(-1)?.[0]).toContain("output_audio_buffer.clear");
  vi.advanceTimersByTime(9999);
  expect(stop).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(events.phase).toHaveBeenLastCalledWith("idle");
  talk.stop();
  expect(stop).toHaveBeenCalledOnce();
  expect(close).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
});
