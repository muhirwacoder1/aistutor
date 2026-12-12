import { describe, expect, it } from "vitest";
import { expression, findGraph, ticks } from "../src/student/graphs";
import { graphLesson } from "../src/student/graphLesson";
import { sketchTrend } from "../src/student/sketchTrend";
import { practiceSets } from "../src/student/practice";

describe("student plots", () => {
  it("evaluates common classroom notation and operator precedence", () => {
    expect(expression("-x^2")!(3)).toBe(-9);
    expect(expression("2(x+1)")!(2)).toBe(6);
    expect(expression("2^3^2")!(0)).toBe(512);
    expect(expression("sin(pi/2)")!(0)).toBeCloseTo(1);
    expect(expression("2^-2")!(0)).toBe(0.25);
    expect(expression("x.foo(2)")).toBeNull();
  });
  it("reads a notebook equation, its selected domain and a follow-up", () => {
    const graph = findGraph("Plot y = x² from 0 to 4");
    expect(graph?.kind).toBe("function");
    if (graph?.kind === "function") {
      expect(graph.range).toEqual([0, 4]);
      expect(graph.at(3)).toBe(9);
    }
    expect(
      graphLesson("What happens when x is 2?\n\nMy page:\ny = x²", "en")?.text,
    ).toContain("(2, 4)");
  });
  it("renders response equations and preserves coordinate order and bar values", () => {
    const graph = findGraph("Draw a parabola", "An example is $y = x^{2}$.");
    expect(graph?.kind).toBe("function");
    expect(findGraph("Line graph through (1, 5), (0, -2)")).toMatchObject({
      kind: "points",
      connect: true,
      points: [
        { x: 1, y: 5 },
        { x: 0, y: -2 },
      ],
    });
    expect(findGraph("Bar chart: Apples: 2, Mangoes: -4")).toMatchObject({
      kind: "bars",
      values: [
        { name: "Apples", value: 2 },
        { name: "Mangoes", value: -4 },
      ],
    });
    expect(findGraph("Compare 1/2 and 2/4")).toBeNull();
    expect(findGraph("Draw a graph about rainfall")).toBeNull();
  });
  it("interprets an unscaled sketch without inventing a slope or points", () => {
    const axes = [
      [
        { x: 0, y: 0 },
        { x: 0, y: 100 },
      ],
      [
        { x: 0, y: 100 },
        { x: 100, y: 100 },
      ],
    ];
    const trace = [
      { x: 5, y: 90 },
      { x: 60, y: 40 },
    ];
    expect(sketchTrend([...axes, trace])).toBe("rising");
    expect(sketchTrend([...axes, trace, [{ x: 5, y: 4 }]])).toBeNull();
    expect(findGraph("Plot 3 points: (1, 2), (2, 3), (3, 5)")?.kind).toBe(
      "points",
    );
  });
  it("covers the data range and can render every question with a graph", () => {
    expect(ticks(-2.1, 2.1)).toEqual([-3, -2, -1, 0, 1, 2, 3]);
    for (const set of practiceSets)
      for (const q of set.questions)
        if (q.graph) expect(findGraph(q.graph)).not.toBeNull();
  });
});
