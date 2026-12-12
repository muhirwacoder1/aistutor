import encoded from "./talkWasm.generated";

let compiled: WebAssembly.Module | null | undefined;
export function talkModule() {
  if (compiled === undefined) {
    try {
      compiled = new WebAssembly.Module(
        Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0)),
      );
    } catch {
      // Some managed browsers restrict WebAssembly through their security policy.
      compiled = null;
    }
  }
  return compiled;
}

type Gate = {
  memory: WebAssembly.Memory;
  pcm(): number;
  detect(reply: number, recorded: number, pauseFrames: number): number;
  quiet(): number;
  volume(): number;
  reset(): void;
};

export function createGate() {
  const module = talkModule();
  if (!module) return;
  try {
    const gate = new WebAssembly.Instance(module).exports as unknown as Gate;
    const samples = new Int16Array(gate.memory.buffer, gate.pcm(), 320);
    return { gate, samples };
  } catch {
    return;
  }
}
