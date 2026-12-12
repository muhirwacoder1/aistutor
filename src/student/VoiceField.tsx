import { useEffect, useRef } from "react";

// Draw the two ribbons once per resize. Audio scales the cached image in CSS.
export function VoiceField({ level }: { level: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const observer = new ResizeObserver(() => {
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!w || !h) return;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = w * ratio;
      canvas.height = h * ratio;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.scale((w * ratio) / 1000, (h * ratio) / 300);
      for (const mirror of [false, true]) {
        ctx.save();
        if (mirror) {
          ctx.translate(1000, 300);
          ctx.scale(-1, -1);
        }
        const ink = ctx.createLinearGradient(0, 0, 445, 0);
        ink.addColorStop(0, mirror ? "#e19dfa22" : "#639dff22");
        ink.addColorStop(0.46, mirror ? "#bb63efbb" : "#4888efbb");
        ink.addColorStop(1, "#8563ff33");
        ctx.strokeStyle = ink;
        ctx.lineWidth = 0.95;
        for (let i = 0; i < 40; i++) {
          const t = i / 39;
          ctx.beginPath();
          ctx.moveTo(-5, 130 + 58 * t);
          ctx.bezierCurveTo(
            85,
            255 - 150 * t,
            125,
            15 + 128 * t,
            212,
            86 + 70 * t,
          );
          ctx.bezierCurveTo(300, 168 + 111 * t, 326, 220 - 160 * t, 500, 150);
          ctx.stroke();
        }
        ctx.restore();
      }
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);
  return (
    <canvas
      aria-hidden="true"
      ref={ref}
      className="voice-field"
      style={{ transform: "scaleY(" + (1 + level * 0.6) + ")" }}
    />
  );
}
