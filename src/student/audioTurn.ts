import type { VoiceInput, VoiceOffer } from "../../services/models/voiceTurn";

export type AskAudio = (
  input: VoiceInput | VoiceOffer,
  signal: AbortSignal,
) => Promise<Response>;

export async function playVoiceResponse(
  response: Response,
  packet: (bytes: Uint8Array) => void,
  caption: (text: string) => void,
) {
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw Error(
      data?.error || "Talk is unavailable (HTTP " + response.status + ").",
    );
  }
  if (
    !response.body ||
    !response.headers.get("content-type")?.includes("text/event-stream")
  )
    throw Error(
      "The voice endpoint is unavailable. Check the tutor deployment.",
    );
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "",
    text = "",
    transcript = "",
    encoded = "",
    played = false,
    completed = false;
  function emit(base64: string) {
    if (!base64) return;
    packet(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)));
    played = true;
  }
  try {
    while (!completed) {
      const { value, done } = await reader.read();
      if (done) break;
      pending += value;
      let end: number;
      while ((end = pending.indexOf("\n")) >= 0) {
        const line = pending.slice(0, end).trimEnd();
        pending = pending.slice(end + 1);
        if (!line.startsWith("data:")) continue;
        const data = line.slice(5).trim();
        if (data === "[DONE]") {
          completed = true;
          break;
        }
        if (!data) continue;
        const event = JSON.parse(data);
        if (event.error || event.choices?.[0]?.finish_reason === "error")
          throw Error("The voice reply was interrupted. Try again.");
        const delta = event.choices?.[0]?.delta;
        if (typeof delta?.content === "string") text += delta.content;
        const audio = delta?.audio;
        if (audio?.transcript) {
          transcript += audio.transcript;
          caption(transcript);
        }
        if (audio?.data) {
          encoded += audio.data;
          const end = encoded.length - (encoded.length % 4);
          emit(encoded.slice(0, end));
          encoded = encoded.slice(end);
        }
        if (event.choices?.[0]?.finish_reason === "length")
          throw Error("The tutor reached its reply limit. Ask it to continue.");
        if (event.choices?.[0]?.finish_reason === "stop" && played) {
          completed = true;
          break;
        }
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  if (completed) emit(encoded);
  if (!played && (text.trim() || transcript.trim())) {
    caption(transcript.trim() || text.trim());
    throw Error(
      "The tutor returned text without sound. Read the answer above or retry for audio.",
    );
  }
  if (!completed || !played)
    throw Error("The tutor did not finish its voice reply. Please try again.");
  return transcript.trim() || text.trim();
}
