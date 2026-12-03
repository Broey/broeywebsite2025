import Image from "next/image";
import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { useAudioPlayer } from "@/components/audio/useAudioPlayer";
import { stories } from "./CollaborationStories";
import { Icon } from "./Icon";
import type { RecordSleeve } from "./notes";
import s from "./collaboration-reveal.module.css";

const excerptLength = 12;
function RecordExcerpt({ src, start, master }: { src: string; start: number; master: string }) {
  const player = useAudioPlayer();
  const clip = useRef<HTMLAudioElement>(null);
  const stop = useRef<((resume?: boolean) => void) | null>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  useLayoutEffect(() => () => stop.current?.(true), []);

  function listen() {
    if (stop.current) { stop.current(true); return; }
    const audio = clip.current;
    if (!audio) return;
    const resumeDemo = player.currentTrack?.src === master && (player.isPlaying || player.isLoading);
    const end = start + excerptLength;
    let frame = 0;

    function finish(resume = true) {
      if (stop.current !== finish || !audio) return;
      stop.current = null;
      release();
      cancelAnimationFrame(frame);
      audio.onloadedmetadata = audio.onpause = audio.onended = audio.onerror = audio.ontimeupdate = null;
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      setPlaying(false);
      if (resume && resumeDemo) player.togglePlayback();
    }
    function update() {
      if (stop.current !== finish || !audio) return;
      const t = audio.currentTime;
      if (t >= end) { finish(); return; }
      const envelope = Math.max(0, Math.min(1, (t - start) / .14, (end - t) / .48));
      audio.volume = player.volume * envelope;
    }
    function tick() {
      update();
      if (stop.current === finish) frame = requestAnimationFrame(tick);
    }
    function fail() {
      if (stop.current !== finish) return;
      finish();
      setFailed(true);
    }

    const release = player.startLocalPlayback(() => finish(false));
    stop.current = finish;
    setFailed(false);
    setPlaying(true);
    audio.volume = 0;
    audio.muted = player.isMuted;
    // Seek when the media is ready while keeping play() in the tap handler.
    audio.onloadedmetadata = () => { audio.currentTime = start; };
    audio.src = src;
    audio.ontimeupdate = update;
    audio.onpause = () => { if (audio.paused) finish(); };
    audio.onended = () => finish();
    audio.onerror = fail;
    void audio.play().catch(fail);
    frame = requestAnimationFrame(tick);
  }

  return <>
    <audio ref={clip} preload="none" />
    <button className={s.action} onClick={listen}>
      <Icon kind={playing ? "pause" : "play"} />
      {playing ? "Stop excerpt" : "Listen to what we made"}<small>{excerptLength}s</small>
    </button>
    {failed && <p role="status" className={s.error}>The excerpt couldn’t play. Tap to try again.</p>}
  </>;
}

export function CollaborationReveal({ record, heading, master }: {
  record: RecordSleeve; heading: RefObject<HTMLHeadingElement | null>; master: string;
}) {
  const [revealed, setRevealed] = useState(false);
  useLayoutEffect(() => { if (revealed) heading.current?.focus({ preventScroll: true }); }, [heading, revealed]);
  const story = stories.find(item => item.slug === record.slug);
  if (!story) return null;
  const forest = record.slug === "only-u";
  const hook = forest ? story.reflection : "Years in the making.";

  return <section aria-labelledby="relationship-title" className={s.scene}
    data-material={forest ? "forest" : "paper"} data-revealed={revealed}>
    <div className={s.setting} aria-hidden="true">
      <div className={s.aperture}><div className={s.plate}>
        <Image alt="" src={record.cover} fill loading="eager" sizes="(max-width:700px) 94vw, 54vw" />
        {forest && <span className={s.lens}><Image alt="" src={record.cover} fill loading="eager" sizes="(max-width:700px) 94vw, 54vw" /></span>}
      </div></div>
      {forest ? <div className={s.forest}>
        <div className={s.sky} /><div className={s.trees} /><div className={s.canopy} />
      </div> : <div className={s.sheets}>
        <div className={s.leafLeft} /><div className={s.leafRight} />
      </div>}
    </div>
    <p className={s.folio}>Collaboration <span>/</span> {story.artist}</p>
    <div className={s.copy} key={String(revealed)}>
      {revealed && <p className={s.cue}>{forest ? "More than a decade later" : "The record"}</p>}
      <h1 id="relationship-title" ref={heading} tabIndex={-1}>{revealed ? record.title : hook}</h1>
      {revealed ? <>
        <p className={s.credit}>Broey. × {story.artist}</p>
        <p className={s.detail}>{forest ? "Trading ideas with him for a record of our own felt surreal." : "A couple of hours later, we had most of the record."}</p>
        {!forest && <p className={s.reflection}>{story.reflection}</p>}
        {record.audio && <RecordExcerpt src={record.audio} start={forest ? 32.4 : 33} master={master} />}
      </> : <>
        <p className={s.origin}>{story.origin}</p>
        <p className={s.turn}>{forest ? "More than a decade later…" : "Years later, he sent me a demo."}</p>
        <button className={s.action} onClick={() => setRevealed(true)}>
          {forest ? "Reveal what we made" : "Reveal what it became"}<Icon kind="next" />
        </button>
      </>}
    </div>
  </section>;
}
