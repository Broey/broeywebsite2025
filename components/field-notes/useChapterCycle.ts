import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const motionQuery = "(prefers-reduced-motion: no-preference)";
function subscribeMotion(update: () => void) {
  const media = window.matchMedia(motionQuery);
  media.addEventListener("change", update);
  return () => media.removeEventListener("change", update);
}
const allowsMotion = () => window.matchMedia(motionQuery).matches;
const serverMotion = () => false;

export function useChapterCycle(count: number, duration: number, inactive: boolean) {
  const [selected, select] = useState(0);
  const [paused, setPaused] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const motion = useSyncExternalStore(subscribeMotion, allowsMotion, serverMotion);
  const cycling = count > 1 && motion && !inactive && !paused;

  useEffect(() => {
    if (!cycling) return;
    timer.current = window.setTimeout(() => {
      if (!document.hidden && allowsMotion()) select(index => (index + 1) % count);
    }, duration);
    return () => window.clearTimeout(timer.current);
  }, [count, cycling, duration, selected]);

  function pause() {
    window.clearTimeout(timer.current);
    setPaused(true);
  }

  return { selected, select, cycling, motion, paused, pause, resume: () => setPaused(false) };
}
