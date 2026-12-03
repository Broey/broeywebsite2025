"use client";

import { useEffect, useRef } from "react";

type Vec = [number, number, number];
type Vertex = { point: Vec; normal: Vec };
const tau = 2 * Math.PI;
const around = 156;
const across = 48;
const unit = (v: Vec): Vec => {
  const length = Math.hypot(...v);
  return [v[0] / length, v[1] / length, v[2] / length];
};
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function center(t: number): Vec {
  const radius = 1.22 + .48 * Math.cos(3 * t);
  return [radius * Math.cos(2 * t), radius * Math.sin(2 * t), .76 * Math.sin(3 * t)];
}

function camera([x, y, z]: Vec): Vec {
  const tilted = y * Math.cos(.46) - z * Math.sin(.46);
  return [x * Math.cos(.3) - tilted * Math.sin(.3), x * Math.sin(.3) + tilted * Math.cos(.3), y * Math.sin(.46) + z * Math.cos(.46)];
}

// Build the connected surface once. Every light setting uses the same projected mesh.
function makeSculpture() {
  const rings: Vertex[][] = Array.from({ length: around }, (_, i) => {
    const t = i * tau / around;
    const p = center(t);
    const next = center(t + .001);
    const tangent = unit([next[0] - p[0], next[1] - p[1], next[2] - p[2]]);
    const side = unit(cross(tangent, [0, 0, 1]));
    const up = cross(side, tangent);
    return Array.from({ length: across }, (_, j) => {
      const angle = j * tau / across;
      const n: Vec = [0, 0, 0], point: Vec = [0, 0, 0];
      for (let k = 0; k < 3; k++) {
        n[k] = side[k] * Math.cos(angle) + up[k] * Math.sin(angle);
        point[k] = p[k] + (.32 + .055 * Math.cos(3 * t + .4)) * n[k];
      }
      return { point: camera(point), normal: camera(n) };
    });
  });
  const faces = rings.flatMap((ring, i) => ring.map((v, j) => {
    const other = rings[(i + 1) % around];
    const k = (j + 1) % across;
    const corners = [v, other[j], other[k], ring[k]];
    const n: Vec = [0, 0, 0];
    const path = new Path2D();
    corners.forEach(({ point, normal }, m) => {
      const projection = 5 / (5 - point[2] * .23);
      if (m) path.lineTo(point[0] * projection, -point[1] * projection);
      else path.moveTo(point[0] * projection, -point[1] * projection);
      n[0] += normal[0]; n[1] += normal[1]; n[2] += normal[2];
    });
    path.closePath();
    return { path, n: unit(n), depth: corners.reduce((sum, v) => sum + v.point[2], 0), groove: i % 6 === 0 ? .93 : 1 };
  }));
  return faces.sort((a, b) => a.depth - b.depth);
}

const blend = (a: number, b: number, t: number) => a + (b - a) * t;
let sculpture: ReturnType<typeof makeSculpture> | undefined;

function paint(canvas: HTMLCanvasElement, light: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const width = Math.round(w * dpr), height = Math.round(h * dpr);
  if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const t = light / 100;
  const angle = (t - .5) * 2.7;
  const key = unit([Math.sin(angle) * 1.45, .65 + .45 * Math.cos(angle), Math.cos(angle)]);
  const half = unit([key[0], key[1], key[2] + 1]);
  const sky = ctx.createRadialGradient(w * (.17 + t * .68), h * .19, 1, w * .53, h * .32, Math.max(w, h) * .85);
  sky.addColorStop(0, `rgb(${blend(31,89,t)} ${blend(80,51,t)} ${blend(104,87,t)})`);
  sky.addColorStop(.58, "#1d2033"); sky.addColorStop(1, "#10111c");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  const portrait = w < h;
  // Keep the sculpture above the copy even when a narrow screen wraps the heading.
  const caption = canvas.closest('[data-scene="visuals"]')?.querySelector("h1")?.parentElement;
  const clearHeight = caption ? caption.getBoundingClientRect().top - canvas.getBoundingClientRect().top - 12 : h * .58;
  const scale = portrait ? Math.min(w * .232, Math.max(1, clearHeight) * .245) : Math.min(w * .145, h * .16);
  ctx.translate(w * (portrait ? .5 : .65), portrait ? clearHeight * .5 : h * .38);
  ctx.scale(scale, scale);
  const warm: Vec = [blend(75,246,t),blend(195,155,t),blend(224,116,t)];
  const fillLight = unit([-key[0] - .3, -.55, .55]);
  sculpture ??= makeSculpture();
  ctx.lineWidth = .55 / (scale * dpr);
  for (const face of sculpture) {
    const diffuse = Math.max(0, dot(face.n, key));
    const bounce = Math.max(0, dot(face.n, fillLight));
    const specular = Math.pow(Math.max(0, dot(face.n, half)), 24);
    const rim = Math.pow(1 - Math.abs(face.n[2]), 2);
    const channel = (base: number, keyColor: number, fill: number) =>
      Math.min(255, Math.round((base + keyColor * diffuse * .88 + fill * bounce + 99 * specular + 34 * rim) * face.groove));
    ctx.fillStyle = `rgb(${channel(23,warm[0],102)} ${channel(22,warm[1],53)} ${channel(49,warm[2],124)})`;
    ctx.strokeStyle = ctx.fillStyle;
    ctx.fill(face.path); ctx.stroke(face.path);
  }
}

export function LightSculpture({ light }: { light: number }) {
  const surface = useRef<HTMLCanvasElement>(null);
  const latest = useRef(light);
  useEffect(() => { latest.current = light; if (surface.current) paint(surface.current, light); }, [light]);
  useEffect(() => {
    const canvas = surface.current;
    if (!canvas) return;
    const observer = new ResizeObserver(() => paint(canvas, latest.current));
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);
  return <canvas ref={surface} role="img" aria-label="A continuous loop of sculpted metal lit by a movable colored light" />;
}
