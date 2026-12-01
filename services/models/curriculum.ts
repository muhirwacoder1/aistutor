import { z } from "zod";
import { turnOutput, type Evidence, type Language, type TurnInput, type TurnOutput } from "../../packages/protocol/index.ts";
import { curriculumTerms, questionTerms } from "../../packages/protocol/terms.ts";

const localized = (language: Language, en: string, rw: string) =>
  language === "en" ? en : language === "rw" ? rw : `${en}\n\n${rw}`;

const modelReply = z.object({ hint: z.string().trim().min(8).max(360), quote: z.string().trim().min(16).max(300) });

function overlap(text: string, keys: Set<string>) {
  return curriculumTerms(text).reduce((count, word) => count + Number(keys.has(word)), 0);
}

function choosePassage(input: TurnInput, evidence: Evidence[]) {
  const keys = new Set(questionTerms(input.text));
  const scored = evidence.map(row => ({ row, score: overlap(row.title + " " + row.excerpt, keys) }));
  scored.sort((a, b) => b.score - a.score || Number(b.row.language === input.language) - Number(a.row.language === input.language));
  const best = scored[0];
  if (!best || best.score === 0) return null;
  const segments = (best.row.excerpt.match(/[^.!?\n]+(?:[.!?]+|$)/g) ?? [best.row.excerpt])
    .map(value => value.trim()).filter(value => value.length > 15);
  segments.sort((a, b) => overlap(b, keys) - overlap(a, keys));
  const joined = segments[0] ?? best.row.excerpt.trim();
  return { ...best.row, passage: joined.length <= 300 ? joined : joined.slice(0, 300).replace(/\s+\S*$/, "") + "…" };
}

function checkFractions(text: string, evidence: Evidence) {
  if (!/cross[- ](?:multip|product)|gukuba ubusobekeranye/i.test(evidence.excerpt)) return null;
  if (!/equal|equivalent|compare|larger|smaller|greater|less|ingana|gereranya/i.test(text)) return null;
  const parts = [...text.matchAll(/(?<![\d/−-])(\d{1,6})\s*\/\s*(\d{1,6})(?![\d/])/g)];
  if (parts.length !== 2 || parts.some(part => Number(part[2]) === 0)) return null;
  const [[leftNum, leftDen], [rightNum, rightDen]] = parts.map(part => [Number(part[1]), Number(part[2])]);
  return {
    left: leftNum * rightDen,
    right: rightNum * leftDen,
    bars: (leftNum === 1 && leftDen === 2 && rightNum === 2 && rightDen === 4) ||
      (rightNum === 1 && rightDen === 2 && leftNum === 2 && leftDen === 4),
  };
}

type LocalInference = (input: TurnInput, source: Evidence) => Promise<string>;

export async function curriculumAnswer(input: TurnInput, evidence: Evidence[], infer?: LocalInference): Promise<TurnOutput> {
  const best = choosePassage(input, evidence);
  if (!best) return {
    text: localized(input.language,
      "I couldn’t find that in the published lessons. Try a question about your current topic or ask your teacher.",
      "Sinabonye igisubizo mu masomo yatangajwe. Gerageza kubaza ku ngingo uri kwiga cyangwa ubaze mwarimu."),
    source: null, visual: null,
  };

  const source = `${best.title} · p. ${best.page}`;
  const comparison = checkFractions(input.text, best);
  if (comparison) {
    const { left, right, bars } = comparison;
    return turnOutput.parse({
      text: localized(input.language,
        `Cross-multiply the two fractions. The products are ${left} and ${right}. What does comparing those products tell you?`,
        `Gereranya ibice ukoresheje gukuba ubusobekeranye. Ibisubizo byo gukuba ni ${left} na ${right}. Ubonye iki iyo ubigereranyije?`),
      source, visual: bars ? "fraction-bars" : null,
    });
  }

  if (infer) {
    try {
      const result = modelReply.parse(JSON.parse(await infer(input, best)));
      if (best.excerpt.includes(result.quote)) {
        return turnOutput.parse({ text: `${result.hint}\n\n“${result.quote}”`, source, visual: null });
      }
    } catch {
      // The same published evidence remains usable if local inference is unavailable.
    }
  }

  const intro = localized(input.language,
    "Start with this part of the lesson. What does it tell you?",
    "Tangira kuri iki gice cy’isomo. Ni iki kikwereka?");
  return turnOutput.parse({ text: `${intro}\n\n“${best.passage}”`, source, visual: null });
}
