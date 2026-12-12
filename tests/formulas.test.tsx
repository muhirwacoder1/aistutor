import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { MathText } from "../src/student/MathText";
import { lessonParts, explainSpeech, solvePage } from "../src/student/lesson";
import { pictureCards } from "../src/student/Illustration";
import type { Workspace } from "../src/model";

const integral = String.raw`PTI = \int_{t_1}^{t_2} P(t)\,dt`;
it.each([
  integral,
  "$$\n" + integral + "\n$$",
  "\\[\n" + integral + "\n\\]",
  "PTI = ∫_{t₁}^{t₂} P(t) dt",
])("renders both bounds in a single step for %s", (formula) => {
  const { steps } = lessonParts(
    "1. Start here.\n" + formula + "\n2. Add the strips.",
  );
  expect(steps).toHaveLength(2);
  const html = renderToStaticMarkup(<MathText text={steps[0]} />);
  expect(html).toContain("katex-display");
  expect(html).toContain("msubsup");
  expect(html).not.toContain("katex-error");
});
it("keeps formulas, ordinary prose and a picture sequence separate", () => {
  const { steps, flow } = lessonParts(
    "1. Use $x$ and $y$.\n$$x=\\frac{-b+\\sqrt{b^2-4ac}}{2a}$$\nIce → Water → Steam",
  );
  expect(flow).toHaveLength(3);
  const html = renderToStaticMarkup(<MathText text={steps[0]} />);
  expect(html).toContain("msqrt");
  expect(html).toContain("mfrac");
  expect(
    renderToStaticMarkup(<MathText text={"Use the formula to find x = 3."} />),
  ).not.toContain("katex");
});
it("keeps both worked lesson instructions within the request limit", async () => {
  const askFile = vi.fn(async (q: string) => ({ text: q }));
  const w = { askFile } as unknown as Workspace;
  await explainSpeech(w, "en", "How to integrate", "");
  await solvePage(w, "en", "Page 1", "What is the integral?", [], "");
  for (const [task] of askFile.mock.calls) {
    expect(task.length).toBeLessThanOrEqual(500);
    expect(task).toContain("LaTeX");
  }
});
it("parses labelled picture cards without running model code", () => {
  expect(
    pictureCards(
      "1. ☀️ Sun | Energy warms the water.\n2. ☁️ Cloud | Droplets gather.",
    ),
  ).toEqual([
    { label: "☀️ Sun", detail: "Energy warms the water." },
    { label: "☁️ Cloud", detail: "Droplets gather." },
  ]);
});
