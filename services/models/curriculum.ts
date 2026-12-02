import { turnOutput, type Evidence, type Language, type TurnInput, type TurnOutput } from "../../packages/protocol/index.ts";
import { curriculumTerms, questionTerms } from "../../packages/protocol/terms.ts";

const localized = (language: Language, en: string, rw: string) =>
  language === "en" ? en : language === "rw" ? rw : `${en}\n\n${rw}`;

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

export async function curriculumAnswer(input: TurnInput, evidence: Evidence[]): Promise<TurnOutput> {
  const best = choosePassage(input, evidence);
  if (!best) return {
    text: localized(input.language,
      "Connect to the live tutor for help with this study question.",
      "Huza na TR Tutor kugira ngo igufashe kuri iki kibazo."),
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

  const intro = localized(input.language,
    "Start with this part of the lesson. What does it tell you?",
    "Tangira kuri iki gice cy’isomo. Ni iki kikwereka?");
  return turnOutput.parse({ text: `${intro}\n\n“${best.passage}”`, source, visual: null });
}
