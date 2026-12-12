import type { Point } from "./graphs";

export function sketchTrend(
  lines: Point[][],
): "rising" | "falling" | "level" | null {
  // Recognize the simplest unlabelled graph locally. Extra marks may be labels,
  // so send those drawings to the reader instead of assigning guessed values.
  if (lines.length !== 3 || lines.some((line) => line.length < 2)) return null;
  const strokes = lines.map((line) => {
    let left = Infinity,
      right = -Infinity,
      top = Infinity,
      bottom = -Infinity;
    for (const p of line) {
      left = Math.min(left, p.x);
      right = Math.max(right, p.x);
      top = Math.min(top, p.y);
      bottom = Math.max(bottom, p.y);
    }
    return { line, left, right, top, bottom, w: right - left, h: bottom - top };
  });
  for (const horizontal of strokes) {
    if (horizontal.w < 40 || horizontal.h > horizontal.w * 0.07) continue;
    for (const vertical of strokes) {
      if (
        vertical === horizontal ||
        vertical.h < 40 ||
        vertical.w > vertical.h * 0.07
      )
        continue;
      const ox = (vertical.left + vertical.right) / 2,
        oy = (horizontal.top + horizontal.bottom) / 2;
      const tolerance = Math.min(horizontal.w, vertical.h) * 0.13;
      if (
        Math.abs(horizontal.left - ox) > tolerance ||
        Math.abs(vertical.bottom - oy) > tolerance
      )
        continue;
      const trace = strokes.find((s) => s !== horizontal && s !== vertical)!;
      if (
        trace.w < horizontal.w * 0.3 ||
        trace.left < ox - tolerance ||
        trace.right > horizontal.right + tolerance ||
        trace.bottom > oy + tolerance ||
        trace.top < vertical.top - tolerance ||
        (Math.abs(trace.top - oy) < tolerance && trace.h < tolerance)
      )
        continue;
      const ordered =
        trace.line[0].x < trace.line.at(-1)!.x
          ? trace.line
          : [...trace.line].reverse();
      const a = ordered[0],
        b = ordered.at(-1)!;
      if (b.x - a.x < trace.w * 0.9) continue;
      const trend = a.y - b.y;
      if (
        ordered.some(
          (p) =>
            Math.abs(a.y + ((p.x - a.x) * (b.y - a.y)) / (b.x - a.x) - p.y) >
            Math.max(4, vertical.h * 0.07),
        )
      )
        continue;
      if (Math.abs(trend) <= vertical.h * 0.06) return "level";
      return trend > 0 ? "rising" : "falling";
    }
  }
  return null;
}
