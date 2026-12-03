// Both the light study and the paper handoff use the same folded surface.
export function ribbonPoint(u: number, v: number) {
  const angle = u * Math.PI * 2;
  const width = .09 + .36 * Math.sin(Math.PI * u) ** .72;
  const twist = 1.18 * angle - .65;
  const z = .24 * Math.sin(angle - .9) + width * v * Math.sin(twist);
  const x = (u * 1.88 - .94 + .25 * Math.sin(angle + .38) + .20 * z) / (1 - .18 * z);
  const y = (.32 * Math.sin(angle - .55) - .53 * (u - .5) + width * v * Math.cos(twist)
    + .045 * Math.sin(2 * angle + v * 2)) / (1 - .18 * z);
  return { x, y };
}

export function ribbonProjection(w: number, h: number) {
  const portrait = w < h;
  const scaleX = portrait ? w * 1.03 : Math.min(w * .49, h * .9);
  return { cx: w * .57, cy: h * (portrait ? .575 : .51), scaleX,
    scaleY: portrait ? h * .58 : scaleX, angle: portrait ? -.77 : -.34 };
}
