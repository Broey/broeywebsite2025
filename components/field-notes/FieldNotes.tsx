"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";
import { Collaborations, CoverPrint, Fold, initialKick, kickStepMs, LightStudy, Mark, SkyHorizon, Rhythm, Sleeves, WebProof, Workbench } from "./Artifacts";
import type { ChapterNote, RecordSleeve } from "./notes";
import { Influences, TopSongs } from "./Listening";
import { ArtistChapter, CollaborationStories } from "./CollaborationStories";
import { CollaborationReveal } from "./CollaborationReveal";
import editorial from "./looking-ahead-editorial.module.css";
import ahead from "./looking-ahead.module.css";
import stories from "./collaboration.module.css";
import * as OriginalListening from "./OriginalListening";
import listening from "./listening.module.css";
import s from "./notes.module.css";
import "./chapter-transitions.css";
import { prepareChapterInk } from "./ChapterInk";

import { useAudioPlayer } from "@/components/audio/useAudioPlayer";
import { wrappedDemoTrack } from "./soundtrack";
import { Icon } from "./Icon";

const number = (n: number) => String(n).padStart(2, "0");
const clock = (n: number) => Math.floor(n / 60) + ":" + number(Math.floor(n % 60));
// List pairs in reading order so reversing a turn uses the same visual material.
const chapterHandoffs: Record<string, string> = {
  "learning/workflow": "beats",
  "building/experimentation": "desk",
  "experimentation/visuals": "exposure",
  "visuals/website": "exposure",
  "website/rotation": "sleeve",
  "ahead/skies": "horizon",
};

type FieldNotesProps = {
  baselineMotion: boolean;
  chapters: ChapterNote[];
  initial: number;
  records: RecordSleeve[];
  originalListening: boolean;
  originalCollaboration: boolean;
  separatedFallback: boolean;
  originalSculpture: boolean;
  nightEnding: boolean;
  stillClouds: boolean;
  soundtrack: { master: string; mix: string | null };
};

export function FieldNotes({ chapters: notes, initial, records, baselineMotion, separatedFallback, originalCollaboration, originalListening, originalSculpture, nightEnding, stillClouds, soundtrack }: FieldNotesProps) {
  const [{ page, withHandoff }, setChapter] = useState({ page: initial, withHandoff: false });
  const destination = useRef(initial);
  const transition = useRef<ViewTransition | null>(null);
  const ink = useRef<ReturnType<typeof prepareChapterInk>>(undefined);
  const [kickSteps, setKickSteps] = useState(initialKick);
  const [mixPlaying, setMixPlaying] = useState(false);
  const [recordPlaying, setRecordPlaying] = useState(false);
  const resumeAfterRecord = useRef(false);
  const player = useAudioPlayer();
  const ownsDemo = player.currentTrack?.src === soundtrack.master;
  const fullPlaying = ownsDemo && player.isPlaying;
  const time = ownsDemo ? player.currentTime : 0;
  const duration = ownsDemo && player.hasMetadata ? player.duration : 259;
  const [error, setError] = useState("");
  const mix = useRef<HTMLAudioElement>(null);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const update = () => setHidden(document.hidden);
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  const previousTrack = useRef(player.currentTrack?.src);
  const pauseSiteAudio = player.pausePlayback;
  useEffect(() => {
    if (previousTrack.current && previousTrack.current !== soundtrack.master) pauseSiteAudio();
  }, [pauseSiteAudio, soundtrack.master]);
  const dialog = useRef<HTMLDialogElement>(null);
  const [indexOpen, setIndexOpen] = useState(false);
  const [chosenSong, setChosenSong] = useState<number | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const note = notes[page];
  const cover = page === 0;
  const finale = note.id === "skies";
  const studioAhead = note.id === "ahead" && note.artwork === "studio";
  const editorialAhead = note.id === "ahead" && note.artwork === "editorial";
  const skyScene = finale || (note.id === "ahead" && note.artwork === "sky");
  const night = skyScene && nightEnding;
  const canSeek = ownsDemo && player.hasMetadata && duration > 0;
  const journalLink = finale && <Link className={s.journalLink} href="/journal/2026-in-retrospect">Read the full retrospective <Icon kind="outward" /></Link>;
  const count = notes.length - 1;

  const stopTransition = useCallback(() => {
    if (!transition.current) return;
    transition.current.skipTransition();
    transition.current = null;
    ink.current?.remove();
    ink.current = undefined;
    delete document.documentElement.dataset.wrappedTurn;
    delete document.documentElement.dataset.wrappedDirection;
  }, []);
  useEffect(() => stopTransition, [stopTransition]);

  const turn = useCallback((next: number) => {
    if (next < 0 || next >= notes.length) return;
    dialog.current?.close();
    if (next === destination.current) {
      heading.current?.focus({ preventScroll: true });
      return;
    }
    const from = destination.current;
    destination.current = next;
    const commit = (withHandoff: boolean) => {
      flushSync(() => {
        if (next === 0) setKickSteps(initialKick);
        setError("");
        setChapter({ page: next, withHandoff });
      });
      const url = new URL(window.location.href);
      if (next) url.searchParams.set("scene", notes[next].id);
      else url.searchParams.delete("scene");
      window.history.replaceState(window.history.state, "", url);
      window.scrollTo({ top: 0, behavior: "instant" });
      heading.current?.focus({ preventScroll: true });
    };
    if (transition.current || !document.startViewTransition || document.hidden ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      stopTransition();
      commit(false);
      return;
    }

    const earlier = notes[Math.min(from, next)].id;
    const later = notes[Math.max(from, next)].id;
    const { dataset } = document.documentElement;
    const pair = `${earlier}/${later}`;
    let mode = Math.abs(next - from) > 1 ? "jump" : chapterHandoffs[pair] ?? "leaf";
    if (!baselineMotion && next === from + 1) {
      if (pair === "visuals/website") mode = "discovery";
      if (pair === "ahead/skies" && editorialAhead) mode = "afterword";
      if (pair === "ahead/skies" && studioAhead) mode = "studio-night";
      const arrival = notes[next];
      if (pair === "influences/ahead" && !originalListening && nightEnding && arrival.id === "ahead" && arrival.artwork === "sky") mode = "credits";
      const yearTurn = pair === "influences/ahead" && arrival.id === "ahead" && arrival.artwork === "editorial";
      if (yearTurn || pair === "cover/music" || (pair === "experimentation/visuals" && !originalSculpture)) {
        ink.current = prepareChapterInk(pair);
        if (ink.current) mode = ink.current.mode;
      }
    }
    dataset.wrappedTurn = mode;
    dataset.wrappedDirection = next > from ? "forward" : "back";
    const handoff = document.startViewTransition(() => {
      if (transition.current !== handoff) return;
      commit(true);
      ink.current?.captureDestination();
    });
    transition.current = handoff;
    void handoff.ready.then(() => {
      if (transition.current === handoff && ink.current) {
        const duration = getComputedStyle(document.documentElement, "::view-transition-group(wrapped-ink)").animationDuration;
        ink.current.play(parseFloat(duration) * (duration.endsWith("ms") ? 1 : 1000));
      }
    }, () => {}); // Interrupting a snapshot rejects ready.
    void handoff.finished.finally(() => {
      if (transition.current !== handoff) return;
      transition.current = null;
      ink.current?.remove();
      ink.current = undefined;
      delete dataset.wrappedTurn;
      delete dataset.wrappedDirection;
    });
  }, [notes, editorialAhead, studioAhead, stopTransition, baselineMotion, originalListening, nightEnding, originalSculpture]);

  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (document.querySelector("dialog[open]") || e.altKey || e.ctrlKey || e.metaKey || (e.target instanceof HTMLElement && e.target.closest("input,video,audio,textarea,select"))) return;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        turn(destination.current + (e.key === "ArrowRight" ? 1 : -1));
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [turn]);

  async function toggleMix() {
    const player = mix.current;
    if (!player) return;
    if (!player.paused) { player.pause(); return; }
    pauseSiteAudio();
    player.volume = 0.42;
    setError("");
    try { await player.play(); }
    catch { setError("The instrumental couldn’t play. Try sound again."); }
  }

  function toggleDemo() {
    mix.current?.pause();
    resumeAfterRecord.current = false;
    setError("");
    if (ownsDemo && !player.hasError) player.togglePlayback();
    else player.playTrack(wrappedDemoTrack(soundtrack.master));
  }

  const duckMix = useCallback((auditioning: boolean) => {
    if (auditioning) pauseSiteAudio();
    if (mix.current) mix.current.volume = auditioning ? 0.09 : 0.42;
  }, [pauseSiteAudio]);

  const recordPlayback = useCallback((active: boolean) => {
    setRecordPlaying(active);
    const ambient = mix.current;
    if (!ambient) return;
    if (active && !ambient.paused) {
      resumeAfterRecord.current = true;
      ambient.pause();
    } else if (!active && resumeAfterRecord.current) {
      resumeAfterRecord.current = false;
      void ambient.play().catch(() => setMixPlaying(false));
    }
  }, []);

  const listeningLayout = !originalListening && (note.id === "rotation" || note.id === "influences");
  const artistRecord = "release" in note ? records.find(record => record.slug === note.release) : undefined;
  const storyLayout = artistRecord || (note.id === "collaboration" && !originalCollaboration);

  function art() {
    switch (note.id) {
      case "cover": return <CoverPrint />;
      case "music": return <Sleeves records={records} onPlayback={recordPlayback} inactive={hidden || indexOpen} />;
      case "collaboration": return <Collaborations records={records} />;
      case "learning": return <Rhythm steps={kickSteps} setSteps={setKickSteps} onAudition={duckMix} />;
      case "workflow": return <div className={s.patternPrint} aria-hidden="true"
        style={{ "--loop-duration": kickSteps.length * kickStepMs + "ms", "--step-count": kickSteps.length } as CSSProperties}>
        {kickSteps.map((hit, i) => <i key={i} data-hit={hit} style={{ "--beat-name": `wrapped-beat-${i}`, animationDelay: i * kickStepMs + "ms" } as CSSProperties} />)}
      </div>;
      case "building": return <Workbench inactive={hidden || indexOpen} />;
      case "experimentation": return <Fold />;
      case "visuals": return <LightStudy original={originalSculpture} />;
      case "website": return <WebProof />;
      case "rotation": return originalListening ? <OriginalListening.TopSongs /> : <TopSongs inactive={hidden || indexOpen} chosenSong={chosenSong} onChoose={setChosenSong} />;
      case "influences": return originalListening ? <OriginalListening.Influences /> : <Influences hidden={hidden} />;
      case "ahead":
      case "skies": return null;
    }
  }

  return <div className={editorialAhead ? `${s.root} ${editorial.paper}` : s.root} data-scene={note.id} data-night={night || undefined} data-playing={fullPlaying} data-background={hidden}>
    {soundtrack.mix && <audio ref={mix} src={soundtrack.mix} loop preload="none" onPlaying={() => setMixPlaying(true)} onPause={() => setMixPlaying(false)} />}
    <header className={s.header}><div className={s.identity}><Link href="/" aria-label="Broey. home"><Mark /></Link><i /><span>Wrapped / 2026</span></div>
      <nav aria-label="Experience controls" className={s.controls}>
        {soundtrack.mix && !fullPlaying && !recordPlaying && <button aria-label={mixPlaying ? "Mute instrumental" : "Play instrumental loop"} aria-pressed={mixPlaying} onClick={() => {
          void toggleMix();
        }}><Icon kind={mixPlaying ? "sound" : "mute"} />Sound {mixPlaying ? "on" : "off"}</button>}
        {ownsDemo && !finale && !(artistRecord && recordPlaying) && <button aria-label={fullPlaying ? "Pause Through Open Skies" : "Resume Through Open Skies"} onClick={toggleDemo}><Icon kind={fullPlaying ? "pause" : "play"} />Demo</button>}
        <button onClick={() => { dialog.current?.showModal(); setIndexOpen(true); }} aria-haspopup="dialog"><Icon kind="index" />Chapters</button>
      </nav>
    </header>
    {(error || (ownsDemo && player.hasError)) && <div role="status" className={s.error}>{error || "The demo couldn’t load. Tap play to retry."}</div>}
    <div className={s.sceneScroll} key={note.id} data-handoff={withHandoff || undefined}>
    <div className={editorialAhead ? editorial.stage : studioAhead ? ahead.stage : storyLayout ? stories.stage : `${s.stage} ${listeningLayout ? listening[note.id] : ""} ${cover ? s.cover : ""} ${skyScene ? s.finale : ""}`}
      onTouchStart={e => {
        if ((e.target as Element).closest("dialog,button,a,input,video,audio,label") || e.touches.length !== 1) { touch.current = null; return; }
        touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }}
      onTouchCancel={() => { touch.current = null; }}
      onTouchEnd={e => {
        const start = touch.current;
        touch.current = null;
        if (!start || e.touches.length) return;
        const dx = e.changedTouches[0].clientX - start.x;
        const dy = e.changedTouches[0].clientY - start.y;
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.8) turn(destination.current + (dx < 0 ? 1 : -1));
      }}>
      {editorialAhead ? <>
        <div className={editorial.label}>{note.label}</div>
        <div className={editorial.year} aria-hidden="true"><span>2026</span><i>2027</i></div>
        <div className={editorial.note}>
          <h1 className={editorial.title} ref={heading} tabIndex={-1}>{note.title} <em>{note.emphasis}</em></h1>
          <p>{note.paragraphs[0]}</p>
          <p>{note.paragraphs[1]}</p>
        </div>
        <button type="button" className={editorial.cue} onClick={() => turn(page + 1)}>
          <span>{note.paragraphs[2]}</span><Icon kind="next" />
        </button>
      </> : artistRecord && !separatedFallback ? <CollaborationReveal record={artistRecord} heading={heading} master={soundtrack.master} onPlayback={recordPlayback} />
      : artistRecord ? <ArtistChapter record={artistRecord} heading={heading} /> : storyLayout ? <CollaborationStories records={records} heading={heading} /> : <>
      {studioAhead && <div className={ahead.sculpture} role="img" aria-label="2026 turns into 2027">
        <div className={ahead.light} />
        <div className={ahead.year} aria-hidden="true"><span>202</span><span className={ahead.hinge}>
          <span className={ahead.six}>6</span><span className={ahead.seven}>7</span>
        </span></div>
      </div>}
      {skyScene && <SkyHorizon night={night} stillClouds={stillClouds} progress={duration > 0 ? Math.min(time / duration, 1) : 0} />}
      <div className={studioAhead ? ahead.copy : s.copy} data-listening-copy={listeningLayout || undefined}>
        {!studioAhead && note.id !== "website" && <div className={s.kicker}><i />{cover ? "Artist retrospective" : note.id === "ahead" ? "Looking ahead / 2027" : night ? "Exclusive first listen" : finale ? "Broey. / 2026     ·     Exclusive first listen" : note.label}</div>}
        <h1 ref={heading} tabIndex={-1} className={studioAhead ? ahead.title : cover ? s.coverTitle : s.title}>{cover ? <><span>wrapped.</span><em>2026</em></> : night && finale ? <>Through <em>Open <span>Skies</span></em></> : finale ? <>Through<br />Open<br />Skies</> : note.title}{"emphasis" in note && <> <em>{note.id === "website" ? <span>{note.emphasis}</span> : note.emphasis}</em></>}</h1>
        {cover && <h2 className={s.subtitle}>A year in retrospect.</h2>}
        {note.id === "ahead" && <div className={studioAhead ? ahead.message : s.closingNote}>
          {note.paragraphs.map(paragraph => <p key={paragraph} className={s.body}>{paragraph}</p>)}
        </div>}
        {note.id !== "ahead" && note.text && <p className={s.body}>{note.id === "website" && <>When I launched <Link className={s.visitSite} href="/" prefetch={false}>{note.label}</Link> </>}{note.text}</p>}
        {"secondParagraph" in note && <p className={s.body}>{note.secondParagraph}</p>}
        {cover && <div className={s.startButtons}><button className={s.primary} onClick={() => {
          if (soundtrack.mix && mix.current?.paused) void toggleMix();
          turn(1);
        }}><Icon kind="play" />{soundtrack.mix ? "Start with sound" : "Start experience"}</button>
        {soundtrack.mix && <button className={s.textLink} onClick={() => { mix.current?.pause(); turn(1); }}>Start muted</button>}</div>}
        {finale && <div className={s.fullPlayer}>
          <button className={s.demoPlay} onClick={() => void toggleDemo()}>
            <span className={s.playDisc}><Icon kind={fullPlaying ? "pause" : "play"} /></span>
            <span><strong>{fullPlaying ? "Pause the full track" : time > 0 && time < duration ? "Resume the full track" : "Listen to the full track"}</strong>
              <small>{duration > 0 ? clock(duration) + " / " : ""}Late 2026 demo</small></span>
          </button>
          {night && canSeek && <div className={s.nightVolume}>
            <button aria-label={player.isMuted ? "Unmute track" : "Mute track"} aria-pressed={player.isMuted} onClick={player.toggleMute}><Icon kind={player.isMuted ? "mute" : "sound"} /></button>
            <input aria-label="Track volume" type="range" min="0" max="1" step=".01" value={player.isMuted ? 0 : player.volume} onChange={e => player.setPlayerVolume(Number(e.target.value))} />
          </div>}
          {(night || fullPlaying || time > 0) && duration > 0 && <label className={s.seek}
            style={night ? { "--elapsed": `${Math.min(100, time / duration * 100)}%` } as CSSProperties : undefined}><span>{clock(time)}</span>
            <input type="range" min={0} max={duration} step="0.1" value={time} aria-label="Full track position"
              disabled={night && !canSeek} aria-valuetext={`${clock(time)} of ${clock(duration)}`}
              onChange={e => player.seekTo(+e.target.value)} /><span>{clock(duration)}</span></label>}
          {!night && journalLink}
        </div>}
        {night && journalLink}
      </div>
      {!studioAhead && !skyScene && <div className={s.artBoard} data-listening-art={listeningLayout || undefined}><div className={s.artInner}>{art()}</div></div>}
      </>}
    </div>
    </div>
    <footer className={s.footer}>
      <div className={s.timeline} aria-hidden="true">{notes.map((item, i) => <i key={item.id} data-state={i === page ? "current" : i < page ? "past" : ""} />)}</div>
      <div className={s.footerRow}><div className={s.position}><span>{cover ? "00" : number(page)} <b>/ {number(count)}</b></span><i />{note.label}</div>
        <div className={s.turns}>{page > 0 && <button aria-label="Previous chapter" onClick={() => turn(destination.current - 1)}><Icon kind="previous" /></button>}
          <button aria-label={finale ? "Back to cover" : "Next chapter"} onClick={() => turn(finale ? 0 : destination.current + 1)}><span>{finale ? "Replay" : "Next"}</span><Icon kind="next" /></button>
        </div>
      </div>
    </footer>
    <dialog ref={dialog} className={s.dialog} aria-labelledby="notes-index" onClose={() => setIndexOpen(false)} onClick={e => { if (e.target === dialog.current) dialog.current.close(); }}>
      <div className={s.indexBody}><div className={s.indexHead}><h2 id="notes-index">Chapters</h2><button aria-label="Close chapters" onClick={() => dialog.current?.close()}><Icon kind="close" /></button></div>
        <ol>{notes.map((item, i) => <li key={item.id}><button aria-current={page === i ? "step" : undefined} onClick={() => turn(i)}><span>{number(i)}</span>{item.label}</button></li>)}</ol>
      </div>
    </dialog>
  </div>;
}
