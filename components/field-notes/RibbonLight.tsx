"use client";

import { useEffect, useRef } from "react";
import { ribbonPoint, ribbonProjection } from "./ribbon-geometry";

// A single open sheet woven from fine strands. The folds are fixed in space.
// Depth separates the near and far edges when the sheet turns towards us.
function weave() {
  return Array.from({ length: 128 }, (_, strand) => {
    const v = strand / 127 * 2 - 1;
    const path = new Path2D();
    for (let i = 0; i <= 144; i++) {
      const u = i / 144;
      const { x, y } = ribbonPoint(u, v);
      if (i === 0) path.moveTo(x, y);
      else path.lineTo(x, y);
    }
    return { v, path };
  });
}

let strands: ReturnType<typeof weave> | undefined;

function draw(canvas: HTMLCanvasElement, position: number) {
  const ctx = canvas.getContext("2d");
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!ctx || !w || !h) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.round(w * dpr), height = Math.round(h * dpr);
  if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#10121e";
  ctx.fillRect(0, 0, w, h);
  const { cx, cy, scaleX, scaleY, angle } = ribbonProjection(w, h);
  const t = position / 100;
  // Travel around the color wheel from blue through magenta to amber.
  const hue = 210 + 188 * t;
  const glow = ctx.createRadialGradient(w * (.2 + .65*t), h * .47, 0, cx, cy, Math.max(w, h) * .91);
  glow.addColorStop(0, `hsla(${hue},64%,40%,.65)`);
  glow.addColorStop(.58, `hsla(${hue - 16},48%,26%,.51)`);
  glow.addColorStop(1, "transparent");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  ctx.translate(cx, cy);
  ctx.scale(scaleX, scaleY);
  ctx.rotate(angle);
  ctx.globalCompositeOperation = "lighter";
  strands ??= weave();
  const stops = 12;
  for (const { v, path } of strands) {
    const gradient = ctx.createLinearGradient(-1, .14, 1, -.14);
    for (let i = 0; i <= stops; i++) {
      const u = i / stops;
      // The angle of the woven surface changes the reflected band along each strand.
      const angle = Math.PI * (2.55*u + .28*v + .12*Math.sin(5*u) - 1.5*t);
      const glint = Math.pow(Math.max(0, Math.cos(angle)), 1.6 + 4.5*t);
      const edge = Math.abs(v) ** 9;
      const reflection = hue + 29 * Math.sin(angle + .8) - 17 * v;
      gradient.addColorStop(u, `hsla(${reflection},${65 + 18*glint}%,${53 + 25*glint + 8*edge}%,${.22 + .46*glint + .17*edge})`);
    }
    ctx.strokeStyle = gradient;
    ctx.lineWidth = (.82 + .35 * Math.abs(v) ** 8) / Math.sqrt(scaleX * scaleY);
    ctx.stroke(path);
  }
}

export function RibbonLight({ light }: { light: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef(light);
  useEffect(() => {
    latest.current = light;
    const frame = requestAnimationFrame(() => { if (canvas.current) draw(canvas.current, light); });
    return () => cancelAnimationFrame(frame);
  }, [light]);
  useEffect(() => {
    const surface = canvas.current;
    if (!surface) return;
    let frame = 0;
    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => { if (surface) draw(surface, latest.current); });
    }
    const observer = new ResizeObserver(schedule);
    observer.observe(surface);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, []);
  return <canvas ref={canvas} role="img" aria-label="A translucent woven ribbon folding through bands of colored light" />;
}
