import { ribbonPoint, ribbonProjection } from "./ribbon-geometry";
import s from "./notes.module.css";

type Paint = (progress: number) => void;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
function ease(t: number, from: number, to: number) {
  const x = Math.max(0, Math.min(1, (t - from) / (to - from)));
  return x * x * (3 - 2 * x);
}

function titleAperture(ctx: CanvasRenderingContext2D, frame: DOMRect, word: HTMLElement) {
  const style = getComputedStyle(word);
  const text = word.textContent ?? "";
  const range = document.createRange();
  range.selectNodeContents(word);
  const rect = range.getBoundingClientRect();
  if (rect.bottom <= frame.top || rect.top >= frame.bottom) return;
  // A zero-height inline box sits on the actual typeset baseline at any zoom.
  const marker = document.createElement("i");
  marker.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
  word.append(marker);
  const baseline = marker.getBoundingClientRect().top - frame.top;
  marker.remove();
  const x = rect.left - frame.left;
  const pivot = rect.width * .32;
  const font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const tracking = style.letterSpacing;
  const color = style.color;
  return () => {
    const sleeve = document.querySelector(`.${s.fanSleeve}[aria-pressed="true"]`)?.getBoundingClientRect();
    const aimX = sleeve ? sleeve.left - frame.left + sleeve.width * .5 : frame.width * .5;
    const aimY = sleeve ? sleeve.top - frame.top + sleeve.height * .6 : frame.height * .5;
    return (t: number) => {
      const lift = ease(t, 0, .92);
      const scale = 1 + 3.6 * lift * lift;
      ctx.save();
      ctx.globalAlpha = ease(t, 0, .19) * (1 - ease(t, .56, .96));
      ctx.fillStyle = "#19192b";
      ctx.fillRect(0, 0, frame.width, frame.height);
      ctx.translate(lerp(x + pivot, aimX, lift), lerp(baseline, aimY, lift));
      ctx.scale(scale, scale);
      ctx.font = font;
      ctx.letterSpacing = tracking;
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillText(text, -pivot, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = color;
      ctx.globalAlpha = 1 - ease(t, .06, .35);
      ctx.fillText(text, -pivot, 0);
      ctx.restore();
    };
  };
}

function yearAperture(ctx: CanvasRenderingContext2D, frame: DOMRect) {
  const year = "2027";
  const fontSize = Math.min(frame.width * .38, frame.height * .42, 265);
  const font = `750 ${fontSize}px Arial, Helvetica, sans-serif`;
  ctx.save();
  ctx.font = font;
  ctx.letterSpacing = `-${fontSize * .082}px`;
  const glyphs = ctx.measureText(year);
  ctx.restore();
  const x = -glyphs.width / 2;
  const y = (glyphs.actualBoundingBoxAscent - glyphs.actualBoundingBoxDescent) / 2;
  return (t: number) => {
    const open = ease(t, .5, .99);
    const scale = 1 + 9 * open * open;
    ctx.save();
    ctx.fillStyle = "#100e15";
    ctx.globalAlpha = ease(t, 0, .17) * (1 - ease(t, .78, .99));
    ctx.fillRect(0, 0, frame.width, frame.height);
    ctx.translate(frame.width / 2, frame.height / 2);
    ctx.scale(scale, scale);
    ctx.font = font;
    ctx.letterSpacing = `-${fontSize * .082}px`;
    ctx.globalCompositeOperation = "destination-out";
    ctx.globalAlpha = ease(t, .49, .62);
    ctx.fillText(year, x, y);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1 - ease(t, .58, .87);
    ctx.strokeStyle = "#d5bacf";
    ctx.lineWidth = 1.15 / scale;
    // Uncover the fine stroke from left to right before opening the letterforms.
    ctx.beginPath();
    ctx.rect(x - 2, -fontSize, (glyphs.width + fontSize * .15) * ease(t, .21, .48), 2 * fontSize);
    ctx.clip();
    ctx.strokeText(year, x, y);
    ctx.restore();
  };
}

function paperToRibbon(ctx: CanvasRenderingContext2D, frame: DOMRect, files: HTMLElement[]) {
  const edges = files.map(file => {
    const rect = file.getBoundingClientRect();
    const angle = new DOMMatrixReadOnly(getComputedStyle(file).transform).b;
    return { x: rect.left - frame.left, y: rect.top - frame.top, width: rect.width, slope: angle * rect.width };
  });
  if (!edges.some(edge => edge.y >= 0 && edge.y < frame.height)) return;
  return () => {
    const canvas = document.querySelector(`.${s.lightSheet} canvas`);
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const surface = ribbonProjection(rect.width, rect.height);
    const sin = Math.sin(surface.angle), cos = Math.cos(surface.angle);
    // Each paper edge opens into a band on the same mesh that the visitor can relight.
    const bands = edges.map((edge, index) => Array.from({ length: 9 }, (_, j) =>
      Array.from({ length: 37 }, (_, k) => {
        const u = k / 36, v = 2 * (index + j / 8) / edges.length - 1;
        const p = ribbonPoint(u, v);
        return {
          x0: edge.x + edge.width * u, y0: edge.y + (edge.slope < 0 ? -edge.slope : 0) + edge.slope * u + j * .32,
          x1: rect.left - frame.left + surface.cx + surface.scaleX * (p.x * cos - p.y * sin),
          y1: rect.top - frame.top + surface.cy + surface.scaleY * (p.x * sin + p.y * cos),
          curl: Math.sin(u * Math.PI * 2 + index * .48) * Math.min(58, frame.height * .085),
        };
      })));
    return (t: number) => {
      ctx.save();
      const light = ease(t, .17, .76);
      const alpha = ease(t, 0, .12) * (1 - ease(t, .57, .89));
      bands.forEach((band, index) => {
        const p = ease(t, .035 * index, .76 + .035 * index);
        const curl = Math.sin(p * Math.PI);
        const trace = (row: typeof band[number], reverse = false) => {
          for (let i = 0; i < row.length; i++) {
            const pt = row[reverse ? row.length - 1 - i : i];
            const x = lerp(pt.x0, pt.x1, p), y = lerp(pt.y0, pt.y1, p) + pt.curl * curl;
            if (!reverse && i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
        };
        ctx.beginPath();
        trace(band[0]);
        trace(band[8], true);
        ctx.closePath();
        ctx.fillStyle = `rgba(${lerp(231, 158, light)},${lerp(211, 105, light)},${lerp(169, 225, light)},${alpha * (.94 - .52 * light)})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(241,220,255,${alpha * (.28 + .38 * light)})`;
        ctx.lineWidth = .85;
        for (const strand of band) {
          ctx.beginPath();
          trace(strand);
          ctx.stroke();
        }
      });
      ctx.restore();
    };
  };
}

// The temporary plate occupies only the scrollport. Both chapters keep their
// normal mount/unmount lifecycle, including audio ownership and focus.
export function prepareChapterInk(pair: string) {
  const yearTurn = pair === "influences/ahead";
  if (!yearTurn && pair !== "cover/music" && pair !== "experimentation/visuals") return;
  const scene = document.querySelector(`.${s.sceneScroll}`);
  if (!scene) return;
  const frame = scene.getBoundingClientRect();
  const plate = document.createElement("canvas");
  const ctx = plate.getContext("2d");
  if (!ctx || !frame.width || !frame.height) return;
  const dpr = Math.min(window.devicePixelRatio, 1.5);
  plate.width = Math.round(frame.width * dpr);
  plate.height = Math.round(frame.height * dpr);
  ctx.scale(plate.width / frame.width, plate.height / frame.height);
  const word = scene.querySelector<HTMLElement>(`.${s.coverTitle} span`);
  const files = Array.from(scene.querySelectorAll<HTMLElement>(`.${s.fileDrawer} button`));
  const prepare = yearTurn ? () => yearAperture(ctx, frame) : word ? titleAperture(ctx, frame, word) : paperToRibbon(ctx, frame, files);
  if (!prepare) return;
  plate.setAttribute("aria-hidden", "true");
  plate.setAttribute("data-wrapped-ink", "");
  Object.assign(plate.style, {
    left: frame.left + "px", top: frame.top + "px", width: frame.width + "px", height: frame.height + "px",
  });
  document.body.append(plate);
  let raf = 0;
  let paint: Paint | undefined;
  if (word) prepare()?.(0);
  return {
    mode: yearTurn ? "year-aperture" : word ? "aperture" : "paper",
    captureDestination() { paint = prepare(); paint?.(0); },
    play(duration: number) {
      const start = performance.now();
      function draw(now: number) {
        const t = Math.max(0, Math.min(1, (now - start) / duration));
        ctx!.clearRect(0, 0, frame.width, frame.height);
        paint?.(t);
        if (t < 1) raf = requestAnimationFrame(draw);
      }
      raf = requestAnimationFrame(draw);
    },
    remove() { cancelAnimationFrame(raf); plate.remove(); },
  };
}
