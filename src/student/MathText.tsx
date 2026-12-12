import katex from "katex";
import "katex/dist/katex.min.css";
import { prepareFormulas } from "./formulas";

function Formula({ token }: { token: string }) {
  const fraction = token.match(/^(\d+)\/(\d+)$/);
  const block = token.startsWith("$$") || token.startsWith("\\[");
  const tex = fraction
    ? `\\frac{${fraction[1]}}{${fraction[2]}}`
    : block || token.startsWith("\\(")
      ? token.slice(2, -2)
      : token.slice(1, -1);
  try {
    const html = katex.renderToString(tex.trim(), {
      displayMode: block,
      throwOnError: true,
      trust: false,
      strict: "ignore",
      maxSize: 12,
      maxExpand: 500,
      output: "htmlAndMathml",
    });
    return (
      <span
        className={block ? "formula-block" : "formula-inline"}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  } catch {
    return <span>{tex}</span>;
  }
}

export function MathText({ text }: { text: string }) {
  const tokens = prepareFormulas(text).split(
    /(\$\$[\s\S]+?\$\$|\$[^$\n]+\$|\\\([\s\S]+?\\\)|\\\[[\s\S]+?\\\]|\b\d{1,6}\/\d{1,6}\b)/g,
  );
  return (
    <>
      {tokens.map((token, i) =>
        i % 2 === 0 ? (
          <span key={i}>{token}</span>
        ) : (
          <Formula key={i} token={token} />
        ),
      )}
    </>
  );
}
