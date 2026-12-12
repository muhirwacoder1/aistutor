// Join display math before splitting the lesson into lines or numbered steps.
export function prepareFormulas(text: string) {
  return text
    .replace(/```(?:latex|tex|math)\s*([\s\S]*?)```/gi, (_, body: string) =>
      body.trim(),
    )
    .replace(
      /\$\$([\s\S]*?)\$\$|\\\[([\s\S]*?)\\\]|\\\(([\s\S]*?)\\\)/g,
      (whole: string) => whole.replace(/\s*\n\s*/g, " "),
    )
    .split("\n")
    .map((line) => {
      const prefix = line.match(/^\s*(?:(?:step\s*)?\d{1,2}[.):]\s+)?/i)![0];
      const raw = line
        .slice(prefix.length)
        .trim()
        .replace(/^`([^`]+)`$/, "$1");
      if (!raw || /\$|\\[\[(]/.test(raw)) return line;
      const math = raw
        .replace(/∫/g, "\\int ")
        .replace(/²/g, "^{2}")
        .replace(/³/g, "^{3}")
        .replace(/₍/g, "(")
        .replace(/₎/g, ")")
        .replace(
          /[₀-₉]+/g,
          (digits) =>
            "_{" +
            Array.from(digits, (d) => d.charCodeAt(0) - 8320).join("") +
            "}",
        )
        .replace(/×/g, "\\times ")
        .replace(/÷/g, "\\div ")
        .replace(/−/g, "-");
      // Plain, self-contained equations and bare TeX. Leave prose untouched.
      const tex =
        /\\(?:int|sum|prod|sqrt|frac|dfrac|lim|begin|binom|partial|vec)(?![a-zA-Z])/.test(
          math,
        );
      const equation =
        /^[A-Za-z0-9+*/^_{}=().,\s-]+$/.test(math) && /[=^_]/.test(math);
      const words = math
        .replace(/\\[A-Za-z]+(?:\{[^{}]*\})?/g, "")
        .match(/[a-z]{4,}/gi);
      if ((!tex && !equation) || words?.some((w) => w !== w.toUpperCase()))
        return line;
      return prefix + "$$" + math + "$$";
    })
    .join("\n");
}
