import { it, expect, vi } from "vitest";
import {
  explainSpeech,
  solvePage,
  topic,
  lessonParts,
} from "../src/student/lesson";
import type { Workspace } from "../src/model";
const response = { text: "Divide both sides by 3", source: null, visual: null };
const history = [{ question: "3x=12", response }];
it("continues with the revised sketch and the previous steps, respecting the passage limit", async () => {
  const askFile = vi.fn(async () => response);
  const w = { askFile } as unknown as Workspace;
  await solvePage(w, "en", "Page 1", "3x=24", history, "What changed?");
  expect(askFile).toHaveBeenCalledWith(
    expect.stringContaining("numbered steps"),
    "en",
    expect.objectContaining({
      text: expect.stringMatching(
        /3x=12.*Divide both sides.*What changed.*3x=24/s,
      ),
    }),
  );
  const work = "z".repeat(8000);
  await solvePage(w, "en", "Page 2", work, history, "Explain this.");
  expect(askFile).toHaveBeenLastCalledWith(
    "Explain this.",
    "en",
    expect.objectContaining({ text: work }),
  );
});
it("uses speech as context without sending audio or requesting a greeting lesson", async () => {
  const askFile = vi.fn(async () => response);
  const w = { askFile } as unknown as Workspace;
  expect(explainSpeech(w, "en", "Hello!", "")).toBeUndefined();
  await explainSpeech(
    w,
    "en",
    "Gravity makes the ball fall.",
    "We are studying motion.",
  );
  expect(askFile).toHaveBeenCalledOnce();
  expect(askFile).toHaveBeenCalledWith(
    expect.stringContaining("numbered steps"),
    "en",
    expect.objectContaining({ text: expect.stringContaining("Gravity makes") }),
  );
});
it("separates steps from process diagrams without splitting decimal values", () => {
  expect(
    lessonParts("1. Start at 3.5 m.\n2. Observe.\nIce → Water → Vapour"),
  ).toEqual({
    steps: ["Start at 3.5 m.", "Observe."],
    flow: ["Ice", "Water", "Vapour"],
  });
  expect(topic("The balls collide")).toBe("collision");
  expect(topic("How does gravity work?")).toBe("gravity");
  expect(topic("falling prices")).toBeNull();
});
