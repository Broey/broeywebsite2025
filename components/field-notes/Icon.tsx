export function Icon({ kind }: { kind: "outward" | "sound" | "mute" | "index" | "play" | "pause" | "previous" | "next" | "close" | "expand" }) {
  const paths = {
    outward: "M6 18 18 6 M7 6h11v11",
    expand: "M14 4h6v6m0-6-7 7M10 20H4v-6m0 6 7-7",
    sound: "M3 9h4l5-4v14l-5-4H3z M15 8q4 4 0 8 M18 5q7 7 0 14",
    mute: "M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6-6 6",
    index: "M3 6h3m3 0h12M3 12h3m3 0h12M3 18h3m3 0h12",
    pause: "M8 5v14M16 5v14",
    play: "M7 4l13 8-13 8z",
    previous: "M15 5l-7 7 7 7",
    next: "M9 5l7 7-7 7",
    close: "M5 5l14 14m0-14L5 19",
  };
  return <svg width="19" height="19" viewBox="0 0 24 24" fill={kind === "play" ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[kind]} /></svg>;
}
