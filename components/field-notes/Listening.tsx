import Image from "next/image";
import { useEffect, useState, type CSSProperties } from "react";
import { Icon } from "./Icon";
import { influences, songs } from "./listening-selection";
import { useChapterCycle } from "./useChapterCycle";
import s from "./listening.module.css";

const gallery = "/assets/wrapped/2026/listening";
const cover = (id: number) => gallery + "/track-" + id + ".webp";
const portrait = (id: number) => gallery + "/artist-" + id + ".webp";

export function TopSongs({ inactive, chosenSong, onChoose }: {
  inactive: boolean;
  chosenSong: number | null;
  onChoose: (index: number) => void;
}) {
  const [browsing, setBrowsing] = useState(false);
  const hasChosen = chosenSong !== null;
  const cycle = useChapterCycle(songs.length, 6000, inactive || browsing || hasChosen);
  const selected = chosenSong ?? cycle.selected;
  function choose(index: number) {
    cycle.pause();
    onChoose(index);
  }
  return <>
    <div className={s.spill} aria-hidden="true">
      {songs.map((song, i) => <span key={song.deezer} data-current={i === selected || undefined}
        style={{ backgroundImage: `url(${cover(song.deezer)})` }} />)}
    </div>
    <figure className={s.sleeve}>
      {songs.map((song, i) => <Image key={song.deezer} src={cover(song.deezer)} data-current={i === selected || undefined}
        alt={i === selected ? `Release artwork for ${song.title}` : ""} width={440} height={440} unoptimized />)}
    </figure>
    <ul className={s.archive} aria-label="Songs on repeat" role="list"
      onFocus={() => setBrowsing(true)}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setBrowsing(false); }}>
      {songs.map((song, i) => (
        <li key={song.deezer} data-selected={i === selected || undefined}>
          <button className={s.selection} aria-expanded={i === selected} aria-controls={`listen-${song.deezer}`} onClick={() => choose(i)}>
            <Image src={cover(song.deezer)} alt="" width={52} height={52} unoptimized />
            <span><strong>{song.title}</strong><small>{song.artist}</small></span>
            <span className={s.indicator} aria-hidden="true" />
          </button>
          <div id={`listen-${song.deezer}`} className={s.services} inert={i !== selected} aria-hidden={i !== selected}>
            <div>
              <a
                onClick={() => choose(i)}
                href={`https://www.youtube.com/watch?v=${song.youtubeId}`}
                aria-label={`Listen on YouTube: ${song.title} by ${song.artist} (opens in a new tab)`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Listen on YouTube <Icon kind="outward" />
              </a>
            </div>
          </div>
        </li>
      ))}
    </ul>
  </>;
}

export function Influences({ hidden }: { hidden: boolean }) {
  const [{ index, previous }, setSelection] = useState({ index: 0, previous: -1 });
  const [paused, setPaused] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(true);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => setReduceMotion(media.matches);
    change();
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    if (hidden || reduceMotion || paused) return;
    const timer = window.setInterval(() => setSelection(({ index }) => ({
      previous: index, index: (index + 1) % influences.length,
    })), 2500);
    return () => window.clearInterval(timer);
  }, [hidden, reduceMotion, paused]);

  function prints(offset: number) {
    return influences.map((_, i) => {
      const artist = influences[(i + offset) % influences.length];
      return <Image key={artist.id} src={portrait(artist.id)} alt={!offset && i === index ? artist.name : ""}
        data-position={i === index ? "current" : i === previous ? "leaving" : "waiting"}
        width={800} height={800} unoptimized />;
    });
  }
  return <>
    <div className={s.portraits}>
      <div className={s.mainPrint}>
        {prints(0)}
      </div>
      <div className={s.proofStrip} aria-hidden="true">
        {prints(1)}
      </div>
    </div>
    <ul className={s.names} aria-label="Artists in rotation" role="list">
      {influences.map(({ id, name }, i) => (
        <li key={id} style={{ "--credit-name": `wrapped-credit-${i}` } as CSSProperties}><button aria-pressed={index === i} onClick={() => {
          if (index !== i) setSelection({ previous: index, index: i });
          setPaused(true);
        }}>{name}</button></li>
      ))}
    </ul>
    {!reduceMotion && <button className={s.motion} onClick={() => setPaused(!paused)} aria-label={paused ? "Resume changing portraits" : "Pause changing portraits"}>
      <Icon kind={paused ? "play" : "pause"} />
    </button>}
  </>;
}
