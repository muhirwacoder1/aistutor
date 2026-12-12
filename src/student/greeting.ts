import type { Language } from "../model";
import { deviceVoices } from "./tutorVoices";

export function greetingText(language: Language, firstName?: string) {
  const name = firstName?.trim().slice(0, 50);
  if (language === "rw")
    return (
      (name ? "Muraho, " + name : "Muraho") + "! Ni iki wifuza kwiga uyu munsi?"
    );
  return (
    "Hey " +
    (name || "there") +
    "! What’s on your mind? What would you like to study today?"
  );
}

// Keep the greeting local so it can start before the first model request.
export function playGreeting(
  text: string,
  tag: string,
  preferred: string,
  done: () => void,
  speed = 1,
) {
  const synth = window.speechSynthesis;
  let timer = 0;
  let finished = false;
  let utterance: SpeechSynthesisUtterance | undefined;
  function stop() {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    synth?.removeEventListener("voiceschanged", speak);
    if (utterance) {
      utterance.onstart = utterance.onend = utterance.onerror = null;
      synth?.cancel();
    }
  }
  function finish() {
    if (finished) return;
    stop();
    done();
  }
  function speak() {
    if (finished || utterance) return;
    clearTimeout(timer);
    try {
      const voices = deviceVoices(synth.getVoices(), tag).filter(
        (v) => v.localService,
      );
      const voice = voices.find((v) => v.voiceURI === preferred) ?? voices[0];
      if (!voice) {
        finish();
        return;
      }
      utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = voice.lang;
      utterance.voice = voice;
      utterance.rate = speed;
      utterance.onend = utterance.onerror = finish;
      utterance.onstart = () => {
        clearTimeout(timer);
        timer = window.setTimeout(finish, 12000 / speed);
      };
      timer = window.setTimeout(finish, 1800);
      synth.speak(utterance);
    } catch {
      finish();
    }
  }
  if (!synth) {
    finish();
  } else if (synth.getVoices().length) speak();
  else {
    synth.addEventListener("voiceschanged", speak);
    timer = window.setTimeout(speak, 350);
  }
  return stop;
}
