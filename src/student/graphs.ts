export type Point = { x: number; y: number };
type Equation = {
  kind: "function";
  label: string;
  at: (x: number) => number;
  range: [number, number];
};
type Coordinates = {
  kind: "points";
  label: string;
  points: Point[];
  connect: boolean;
};
type Bars = {
  kind: "bars";
  label: string;
  values: { name: string; value: number }[];
};
export type StudyGraph = Equation | Coordinates | Bars;

const functions: Record<string, (n: number) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  sqrt: Math.sqrt,
  abs: Math.abs,
  ln: Math.log,
  log: Math.log10,
  exp: Math.exp,
};
type Term = (x: number) => number;

// Parse a small mathematical grammar. No arithmetic is executed as JavaScript source.
export function expression(source: string): Term | null {
  const input = source.toLowerCase().replace(/\s+/g, "");
  const tokens = input.match(/\d*\.?\d+|[a-z]+|[()+*/^−×÷-]/g) ?? [];
  if (tokens.join("") !== input || !tokens.length || tokens.length > 100)
    return null;
  let i = 0;
  function atom(): Term {
    const token = tokens[i++];
    if (token === "(") {
      const value = sum();
      if (tokens[i++] !== ")") throw Error();
      return value;
    }
    if (token === "x") return (x) => x;
    if (token === "pi") return () => Math.PI;
    if (token === "e") return () => Math.E;
    if (Object.hasOwn(functions, token) && tokens[i] === "(") {
      const inner = atom();
      return (x) => functions[token](inner(x));
    }
    if (!token || !/^\d*\.?\d+$/.test(token)) throw Error();
    return () => Number(token);
  }
  function signed(): Term {
    if (tokens[i] === "-" || tokens[i] === "−" || tokens[i] === "+") {
      const negative = tokens[i++] !== "+",
        inner = signed();
      return (x) => (negative ? -1 : 1) * inner(x);
    }
    const base = atom();
    if (tokens[i] !== "^") return base;
    i++;
    const exponent = signed();
    return (x) => base(x) ** exponent(x);
  }
  function product(): Term {
    let left = signed();
    while (i < tokens.length) {
      const op = tokens[i];
      const explicit = ["*", "/", "×", "÷"].includes(op);
      if (!explicit && !/^[(a-z]/.test(op)) break;
      if (explicit) i++;
      const a = left,
        b = signed();
      left = op === "/" || op === "÷" ? (x) => a(x) / b(x) : (x) => a(x) * b(x);
    }
    return left;
  }
  function sum(): Term {
    let left = product();
    while (["+", "-", "−"].includes(tokens[i])) {
      const plus = tokens[i++] === "+",
        a = left,
        b = product();
      left = (x) => (plus ? a(x) + b(x) : a(x) - b(x));
    }
    return left;
  }
  try {
    const value = sum();
    return i === tokens.length ? value : null;
  } catch {
    return null;
  }
}

function normalize(text: string) {
  return text
    .replace(/\\(?:left|right)/g, "")
    .replace(/\\(?:cdot|times)/g, "*")
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, "($1)/($2)")
    .replace(/\\sqrt\{([^{}]+)\}/g, "sqrt($1)")
    .replace(/\^\{([^{}]+)\}/g, "^($1)")
    .replace(/\\(sin|cos|tan|ln|log|pi)/g, "$1")
    .replace(/²/g, "^2")
    .replace(/³/g, "^3")
    .replace(/π/g, "pi")
    .replace(/−/g, "-")
    .replace(/√\(/g, "sqrt(");
}

export function findGraph(question: string, response = ""): StudyGraph | null {
  const requested = /\b(graph|plot|chart|trace|sketch|draw|scatter)\b/i.test(
    question,
  );
  const raw = normalize(question);
  const coordinates = /\(\s*-?\d*\.?\d+\s*,\s*-?\d*\.?\d+\s*\)/g;
  if (
    (raw.match(coordinates)?.length ?? 0) < 2 &&
    !requested &&
    !/^\s*\$?(?:y|f\s*\(x\))\s*=/i.test(raw) &&
    !/(?:^|\n)\s*(?:y|f\(x\))\s*=/im.test(raw) &&
    !/\b(graph|plot|chart)\b/i.test(response)
  )
    return null;
  for (const text of [raw, normalize(response)]) {
    if (!text) continue;
    if (/\bbar\b/i.test(question + " " + text)) {
      const entries = [
        ...text.matchAll(
          /(?:^|[:;,\n])\s*([A-Za-z][\w -]{0,22}?)\s*[:=]\s*(-?\d+(?:\.\d+)?)/g,
        ),
      ];
      if (
        entries.length >= 2 &&
        entries.every((m) => Math.abs(Number(m[2])) < 1e12)
      )
        return {
          kind: "bars",
          label: "Bar chart",
          values: entries
            .slice(0, 12)
            .map((m) => ({ name: m[1].trim(), value: Number(m[2]) })),
        };
    }
    const match = text.match(
      /(?:\by|\bf\s*\(\s*x\s*\)|\b(?:graph|plot)(?:\s+(?:of|for))?)\s*(?:=\s*)?((?:(?:sqrt|sin|cos|tan|abs|exp|log|ln|pi)\b|[xe]\b|x(?=\d)|[\d.+*/^()×÷-]|\s)+)/i,
    );
    // Prefer an explicit equation when the sentence starts with "plot y = ...".
    const eq = text.match(/(?:\by|\bf\s*\(\s*x\s*\))\s*=\s*([^\n,$;!?\\]+)/i);
    const points = [
      ...text.matchAll(/\(\s*(-?\d*\.?\d+)\s*,\s*(-?\d*\.?\d+)\s*\)/g),
    ]
      .slice(0, 32)
      .map((m) => ({ x: +m[1], y: +m[2] }));
    if (
      !eq &&
      points.length >= 2 &&
      points.every((p) => Math.abs(p.x) < 1e12 && Math.abs(p.y) < 1e12)
    )
      return {
        kind: "points",
        label: /\b(line|connect)\b/i.test(question)
          ? "Line graph"
          : "Coordinate plot",
        points,
        connect: /\b(line|connect)\b/i.test(question),
      };
    const rawExpr = (eq?.[1] || match?.[1] || "")
      .split(
        /\b(?:for|from|over|where|with|and|on|to|is|at|when|then|between|as|using|in|looks|has)\b|[.](?=\s+[A-Za-z])/i,
      )[0]
      .trim()
      .replace(/[.:\s]+$/, "");
    const at = expression(rawExpr);
    if (at && (eq || /[x(]/i.test(rawExpr))) {
      const domain = raw.match(
        /(?:from|between|for\s+x\s*=)\s*(-?\d+(?:\.\d+)?)\s*(?:to|and|\.\.)\s*(-?\d+(?:\.\d+)?)/i,
      );
      if (
        domain &&
        (+domain[1] >= +domain[2] ||
          Math.abs(+domain[1]) >= 1e12 ||
          Math.abs(+domain[2]) >= 1e12)
      )
        return null;
      const range: [number, number] = domain
        ? [+domain[1], +domain[2]]
        : [-5, 5];
      return { kind: "function", label: "y = " + rawExpr, at, range };
    }
  }
  return null;
}

export function ticks(min: number, max: number) {
  const unit = (max - min) / 5,
    power = 10 ** Math.floor(Math.log10(unit));
  const step =
    ([1, 2, 2.5, 5, 10].find((v) => v * power >= unit) ?? 10) * power;
  const lo = Math.floor(min / step),
    hi = Math.ceil(max / step);
  return Array.from({ length: hi - lo + 1 }, (_, i) =>
    Number(((lo + i) * step).toPrecision(8)),
  );
}
