export const tutorVoices = ["coral", "sage", "ash", "alloy"] as const;

export function deviceVoices(voices: SpeechSynthesisVoice[], language: string) {
  const novelty =
    /^(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Wobble|Fred|Good News|Grandma|Grandpa|Jester|Junior|Kathy|Organ|Superstar|Ralph|Trinoids|Whisper|Zarvox|Hysterical|Deranged|Pipe Organ|Princess|Robot|Eddy|Flo|Reed|Rocko|Sandy|Shelley|Balloons)\b/i;
  const score = (v: SpeechSynthesisVoice) =>
    (/premium|enhanced|natural|neural/i.test(v.name) ? 100 : 0) +
    (/Samantha|Ava|Serena|Aria|Jenny|Google US English|Zira/i.test(v.name)
      ? 30
      : 0) +
    (v.default ? 12 : 0) +
    (v.localService ? 8 : 0) +
    (v.lang === language ? 5 : 0);
  return voices
    .filter(
      (v) =>
        v.lang.split(/[-_]/)[0] === language.split("-")[0] &&
        !novelty.test(v.name),
    )
    .sort((a, b) => score(b) - score(a));
}
