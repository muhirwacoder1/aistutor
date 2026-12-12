import type { ReactNode } from "react";

export const modes = ["Overview", "Canvas", "Chat", "Quizzes", "Talk"] as const;
export type Mode = (typeof modes)[number];

export function Stage({
  mode,
  render,
}: {
  mode: Mode;
  render: (mode: Mode) => ReactNode;
}) {
  return (
    <>
      {modes.map((name) => (
        <div
          key={name}
          className={"mode-screen mode-" + name.toLowerCase()}
          hidden={name !== mode}
        >
          {render(name)}
        </div>
      ))}
    </>
  );
}
