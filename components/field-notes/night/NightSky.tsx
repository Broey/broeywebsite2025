import type { CSSProperties } from "react";
import s from "../notes.module.css";

// Place the stars in the original photograph's coordinates, above its horizon.
// An integer seed gives server and browser the same sky on first paint.
function makeStars() {
  let seed = 261208;
  const sample = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  return Array.from({ length: 150 }, (_, index) => {
    const x = sample() * 1440;
    const y = sample() * 365;
    const radius = .7 + sample() ** 2 * 1.35;
    const light = (.52 + sample() * .46) * (1 - .42 * (y / 365) ** 3);
    return <g key={index} transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`} opacity={light.toFixed(3)}>
      <g className={s.starlight} style={{
        "--period": (4 + sample() * 6).toFixed(2) + "s",
        "--phase": (-sample() * 11).toFixed(2) + "s",
      } as CSSProperties}>
        <circle r={radius.toFixed(2)} />
        {radius > 1.85 && <path opacity=".7" d="M0 -4.1 .6 -.7 2.9 0 .6 .6 0 4.1 -.6 .6 -2.9 0 -.6 -.7Z" />}
      </g>
    </g>;
  });
}
const stars = makeStars();

export function NightSky() {
  return <svg aria-hidden="true" className={s.nightSky} viewBox="0 0 1440 1000" preserveAspectRatio="xMidYMid slice">
    <defs>
      <filter id="skies-moonlight" colorInterpolationFilters="sRGB">
        <feColorMatrix type="matrix" values=".1 .24 .66 0 0  .1 .24 .66 0 0  .1 .24 .66 0 0  0 0 0 1 0" />
        <feComponentTransfer>
          <feFuncR type="table" tableValues=".016 .023 .038 .073 .15 .28 .50 .81 .96" />
          <feFuncG type="table" tableValues=".024 .036 .058 .108 .19 .34 .57 .84 .97" />
          <feFuncB type="table" tableValues=".068 .098 .16 .235 .32 .51 .72 .92 1" />
        </feComponentTransfer>
      </filter>
      <linearGradient id="skies-meteor-tail">
        <stop stopColor="#ecf1ff" /><stop offset=".25" stopColor="#dbe8ff" stopOpacity=".6" />
        <stop offset="1" stopColor="#c1d5f9" stopOpacity="0" />
      </linearGradient>
    </defs>
    <g fill="#eef2ff">{stars}</g>
    <g transform="translate(845 175) rotate(-22)"><path className={s.meteor} d="M0 0 Q3 -1.2 47 0 Q10 .7 0 .55Z" fill="url(#skies-meteor-tail)" /></g>
    <g transform="translate(720 235) rotate(196)"><path className={s.meteor} data-later="" d="M0 0 Q4 -.9 35 0 Q9 .65 0 .5Z" fill="url(#skies-meteor-tail)" /></g>
  </svg>;
}
