import { prepareFormulas } from "./formulas";
import type { Workspace, Language, TurnOutput } from "../model";

type Exchange = { question: string; response: TurnOutput };
const format =
  "Use short numbered steps. Display formulas in $$LaTeX$$ on their own line. Explain symbols simply. For plots give y = ... or coordinates. For illustrations give a separate line with 2–5 short, concrete picture labels with emoji separated by →. Never invent missing data.";

export function canvasContext(
  material: string,
  replies: Exchange[],
  question: string,
) {
  const latest = replies
    .slice(-4)
    .map(
      (r) =>
        "Student: " +
        r.question.slice(-500) +
        "\nTutor: " +
        r.response.text.slice(0, 1500),
    )
    .join("\n");
  // Keep the current work verbatim. Most recent exchanges get the remaining space.
  const work = material.trim();
  const current = question ? "Current request: " + question : "";
  const context = [
    current,
    work && (work.length <= 7980 ? "Current page: " + work : work),
  ]
    .filter(Boolean)
    .join("\n");
  const room = 8000 - context.length - 25;
  return [
    latest && room > 0 ? "Previous work:\n" + latest.slice(-room) : "",
    context,
  ]
    .filter(Boolean)
    .join("\n\n")
    .slice(0, 8000);
}

export async function solvePage(
  w: Workspace,
  language: Language,
  title: string,
  material: string,
  replies: Exchange[],
  prompt: string,
) {
  if (!w.askFile)
    return w.ask(
      [prompt, material].filter(Boolean).join("\n").slice(0, 500),
      language,
    );
  const task =
    "Help with the current notebook work. Follow the latest request. Continue from earlier steps only when relevant. Infer the task from a sketch or equation. If ambiguous, ask a focused question. " +
    format;
  // In a full notebook, carry the request in the question instead of clipping the work.
  const full = material.length + prompt.length + 32 > 8000;
  const focus = prompt || material;
  const request =
    full && prompt
      ? prompt
      : task.length + focus.length + 2 <= 500
        ? task + "\n" + focus
        : task;
  return w.askFile(request, language, {
    name: title.trim() || "Notebook",
    page: 1,
    text: canvasContext(material, replies, full ? "" : prompt),
  });
}

export function explainSpeech(
  w: Workspace,
  language: Language,
  text: string,
  previous: string,
) {
  if (
    !w.askFile ||
    !text.trim() ||
    /^(?:hi|hello|thanks?|thank you|goodbye|murakoze)[.! ]*$/i.test(text.trim())
  )
    return;
  return w.askFile(
    "Write a worked example or explanation for the latest spoken answer. Use the same problem, language, values and units. Clarify the reasoning without introducing a different exercise. " +
      format,
    language,
    {
      name: "Spoken explanation",
      page: 1,
      text: [
        previous ? "Earlier answer: " + previous.slice(-1200) : "",
        "Latest spoken answer: " + text.slice(0, 6600),
      ]
        .filter(Boolean)
        .join("\n"),
    },
  );
}

export function lessonParts(text: string) {
  const lines = prepareFormulas(text)
    .trim()
    .replace(/\*\*/g, "")
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const flow = lines.find(
    (s) =>
      !s.includes("$") &&
      s.includes("→") &&
      s.split("→").every((t) => t.trim() && t.length <= 45) &&
      s.split("→").length <= 5,
  );
  const body = lines.filter((s) => s !== flow).join("\n");
  const numbered = body
    .split(/(?:^|\n)\s*(?:step\s*)?\d{1,2}[.):]\s+/i)
    .filter((s) => s.trim());
  const steps =
    numbered.length > 1 || /^(?:step\s*)?\d{1,2}[.):]\s+/i.test(body)
      ? numbered
      : body.split(/\n+|(?<=[.!?])\s+(?=[A-Z])/).filter(Boolean);
  return { steps, flow: flow?.split("→").map((s) => s.trim()) };
}
export function topic(text: string) {
  if (/\b(collid\w*|collisions?|kugongana)\b/i.test(text)) return "collision";
  if (
    /\b(gravity|gravitational|free[ -]?fall|falling (?:objects?|balls?)|uburemere|rukuruzi)\b/i.test(
      text,
    )
  )
    return "gravity";
  if (/\bosmosis\b/i.test(text)) return "osmosis";
  return null;
}
