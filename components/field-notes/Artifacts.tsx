import Image from "next/image";
import { WrappedReleaseLink } from "@/components/analytics/WrappedEngagement";
import { useAudioPlayer } from "@/components/audio/useAudioPlayer";
import { LightSculpture } from "./LightSculpture";
import { Icon } from "./Icon";
import { NightSky } from "./night/NightSky";
import { RibbonLight } from "./RibbonLight";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type Dispatch, type SetStateAction } from "react";
import type { RecordSleeve } from "./notes";
import { useChapterCycle } from "./useChapterCycle";
import s from "./notes.module.css";

export function Mark() {
  return <span className={s.mark}><Image src="/assets/logos/broey-logo-white-no-background.png" alt="Broey." width={180} height={101} /></span>;
}

export function CoverPrint() {
  return <figure className={s.poster}>
    <div className={s.portraitLight} aria-hidden="true" />
    <div className={s.portraitPlate}>
      <Image src="/assets/brand/broey-headshot-2025.jpg" alt="Broey. in blue studio light" fill sizes="(max-width:700px) 110vw, 65vw" preload />
    </div>
  </figure>;
}

const recordInterval = 3500;
const instrumentInterval = 7500;

function CycleToggle({ cycle, items, disabled = false }: {
  cycle: ReturnType<typeof useChapterCycle>;
  items: string;
  disabled?: boolean;
}) {
  const label = (cycle.paused ? "Resume" : "Pause") + " automatic " + items;
  return <button type="button" className={s.cycleToggle} disabled={disabled} aria-label={label} title={label}
    onClick={cycle.paused ? cycle.resume : cycle.pause}>
    <Icon kind={cycle.paused ? "play" : "pause"} />
  </button>;
}

export function Sleeves({ records, inactive }: { records: RecordSleeve[]; inactive: boolean }) {
  const player = useAudioPlayer();
  const cycle = useChapterCycle(records.length, recordInterval, inactive || player.isPlaying);
  const { selected } = cycle;
  const startedHere = useRef(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const dragged = useRef(false);
  const entry = records[selected];
  const active = Boolean(entry?.audio && entry.audio === player.currentTrack?.src);
  const playing = active && player.isPlaying;
  if (!entry) return null;

  function choose(index: number) {
    cycle.pause();
    const next = (index + records.length) % records.length;
    if (next === selected) return;
    if (active && startedHere.current) player.pausePlayback();
    startedHere.current = false;
    cycle.select(next);
  }
  function toggle() {
    cycle.pause();
    if (!entry.audio) return;
    startedHere.current = true;
    if (active && !player.hasError) player.togglePlayback();
    else player.playTrack({ title: entry.title, artist: entry.artist, src: entry.audio, artwork: entry.cover, releaseUrl: `/music/${entry.slug}` });
  }
  return <div className={s.crate} role="region" aria-label="Record carousel"
    style={{ "--cycle-duration": recordInterval + "ms" } as CSSProperties} onKeyDown={e => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault(); e.stopPropagation();
    choose(selected + (e.key === "ArrowRight" ? 1 : -1));
  }}>
    <div className={s.sleeveFan} aria-label="Choose a cover" role="group"
      onPointerDown={cycle.pause} onPointerMove={e => { if (e.pointerType === "mouse" && (e.movementX || e.movementY)) cycle.pause(); }}
      onTouchStart={e => {
        cycle.pause();
        e.stopPropagation();
        dragged.current = false;
        start.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
      }}
      onTouchCancel={() => { start.current = null; }}
      onTouchEnd={e => {
        e.stopPropagation();
        const origin = start.current;
        start.current = null;
        if (!origin || e.touches.length) return;
        const dx = e.changedTouches[0].clientX - origin.x;
        if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(e.changedTouches[0].clientY - origin.y) * 1.5) {
          dragged.current = true;
          choose(selected + (dx < 0 ? 1 : -1));
        }
      }}
      onClickCapture={e => { if (dragged.current && e.detail > 0) { e.stopPropagation(); dragged.current = false; } }}>
      {records.map((record, i) => {
        let offset = (i - selected + records.length) % records.length;
        if (offset > records.length / 2) offset -= records.length;
        const visible = Math.abs(offset) <= 1;
        return <button key={record.slug} className={s.fanSleeve}
          style={{ "--slot": offset, zIndex: records.length - Math.abs(offset) } as CSSProperties}
          data-visible={visible} tabIndex={-1} aria-hidden={!visible} aria-label={"Focus " + record.title}
          aria-pressed={selected === i} onClick={() => choose(i)}>
          <Image src={record.cover} alt="" width={360} height={360} sizes="(max-width:700px) 50vw, 300px" />
        </button>;
      })}
    </div>
    <div className={s.releasePicker} role="group" aria-label="Select a release" data-cycling={cycle.cycling}>
      {records.map((r, i) => <button key={r.slug} aria-pressed={i === selected} onFocus={cycle.pause} onPointerDown={cycle.pause} onClick={() => choose(i)}>{r.title}</button>)}
      {records.length > 1 && <CycleToggle cycle={cycle} items="record cycling" disabled={player.isPlaying} />}
    </div>
    <div className={s.releaseActions} onFocusCapture={cycle.pause} onPointerDownCapture={cycle.pause}>
      {entry.audio && <button className={s.recordCaption} onClick={toggle} aria-label={(playing ? "Pause " : "Play ") + entry.title}>
        <span><Icon kind={playing ? "pause" : "play"} /></span><span key={entry.slug} className={s.currentCaption}>
          <b>{playing ? "Pause" : "Play"} {entry.title}</b><small>{entry.artist}</small>
        </span>
      </button>}
      <WrappedReleaseLink className={s.textLink} slug={entry.slug} surface="wrapped">Release page</WrappedReleaseLink>
    </div>
    {active && player.hasError && <small role="status">This recording couldn’t load. Try again or open the release.</small>}
  </div>;
}

const collaborations = [
  { slug: "only-u", artist: "Just A Gent", before: "I remember grinding Rocket League to 'Driftless Spirits' thinking about how the record was made.", after: "A decade later, we were trading ideas for OnlyU." },
  { slug: "vultures", artist: "sunscrn", before: "We met in a producer’s Twitch chat.", after: "Years later, he sent the vultures demo. We had most of the record in a couple of hours." },
];

export function Collaborations({ records }: { records: RecordSleeve[] }) {
  const stories = collaborations.filter(story => records.some(record => record.slug === story.slug));
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const story = stories[index];
  const record = records.find(r => r.slug === story?.slug);
  if (!story || !record) return null;
  return <>
    <div className={s.storySleeve} data-revealed={revealed}>
      <Image className={s.storyAtmosphere} src={record.cover} alt="" fill sizes="(max-width:700px) 100vw, 60vw" />
      <div className={s.storyPrint}>
        <Image src={record.cover} alt={revealed ? record.title + " record sleeve" : ""} fill sizes="(max-width:700px) min(80vw, 36svh), min(50vw, 72svh)" />
      </div>
    </div>
    <div className={s.storyArtists} role="group" aria-label="Choose a collaborator">
      {stories.map((item, i) => {
        const open = index === i && revealed;
        return <button key={item.slug} aria-expanded={open} aria-controls="collaboration-story"
          onClick={() => { setIndex(i); setRevealed(!open); }}>
          {item.artist}<span aria-hidden="true">{open ? "−" : "+"}</span>
        </button>;
      })}
    </div>
    <div className={s.connectionCopy} id="collaboration-story" aria-live="polite" aria-atomic="true">
      {revealed && <div key={story.slug}>
        <p>{story.before}</p>
        <p>{story.after}</p>
        {story.slug === "only-u" && <em className={s.idols}>Who said don’t meet your idols?</em>}
      </div>}
    </div>
  </>;
}

const instruments = [
  {
    name: "Drum Grid", workflow: "Groove", width: 1680, height: 919,
    image: "/assets/vsts/drum-grid/drum-grid-native-1680x919.png",
    video: "/assets/vsts/drum-grid/drum-grid-usage.webm",
    note: "A more accessible way to program and interact with my hardware drum machines.",
  },
  {
    name: "SEQ-16", workflow: "Sequence", width: 1530, height: 556,
    image: "/assets/vsts/seq-16/seq-16-native-1530x556.png",
    video: "/assets/vsts/seq-16/seq-16-usage.webm",
    note: "Bringing my favorite sequencing concepts together into a single, familiar workflow.",
  },
  {
    name: "HARMONY", workflow: "Chord", width: 2120, height: 1760,
    image: "/assets/vsts/harmony/harmony-hero-2x.png",
    video: "/assets/vsts/harmony/harmony-usage.webm",
    note: "A more intuitive way to turn complex chord structures into more captivating musical ideas.",
  },
];

export function Workbench({ inactive }: { inactive: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const cycle = useChapterCycle(instruments.length, instrumentInterval, inactive || expanded);
  const { selected } = cycle;
  const [zoom, setZoom] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const tool = instruments[selected];
  const src = tool.image;
  return <div className={s.workbench} style={{ "--cycle-duration": instrumentInterval + "ms" } as CSSProperties}>
    <div className={s.selectionStrip} role="group" aria-label="Choose a workflow" data-cycling={cycle.cycling}>
      {instruments.map((item, i) => <button key={item.name} onFocus={cycle.pause} onPointerDown={cycle.pause}
        onClick={() => { cycle.pause(); cycle.select(i); }} aria-label={item.workflow + " · " + item.name} aria-pressed={i === selected}>{item.workflow}</button>)}
      <CycleToggle cycle={cycle} items="instrument cycling" />
    </div>
    <button className={s.still} aria-haspopup="dialog" aria-label={"Enlarge " + tool.name + " interface"}
      onFocus={cycle.pause} onPointerDown={cycle.pause} onClick={() => {
        cycle.pause(); setZoom(false); dialog.current?.showModal(); setExpanded(true);
      }}>
      <span key={src} className={s.instrumentImage}>
        <Image src={src} fill unoptimized alt={tool.name + " plug-in interface"} />
        {cycle.motion && !inactive && !expanded && <video src={tool.video} poster={src}
          aria-hidden="true" autoPlay muted loop playsInline disablePictureInPicture />}
      </span>
      <span className={s.inspectIcon}><Icon kind="expand" />Enlarge interface</span>
    </button>
    <div className={s.toolNote} aria-live={cycle.cycling ? "off" : "polite"}>
      {instruments.map((item, i) => <div key={item.name} aria-hidden={i !== selected}><strong>{item.name}</strong><p>{item.note}</p></div>)}
    </div>
    <dialog ref={dialog} className={s.lightbox} onClose={() => setExpanded(false)} aria-label={tool.name + " interface close-up"}>
      <div className={s.lightboxBar}><strong>{tool.name}</strong>
        <button aria-pressed={zoom} onClick={() => setZoom(!zoom)}>{zoom ? "Fit image" : "Zoom to 100%"}</button>
        <button onClick={() => dialog.current?.close()}>Close</button>
      </div>
      { /* Keep the native-resolution file for inspecting individual controls. */ }
      <div className={s.imagePan} data-zoom={zoom}>
        <Image unoptimized src={src} width={tool.width} height={tool.height} alt={tool.name + " full-resolution interface"} />
      </div>
    </dialog>
  </div>;
}

export const initialKick = [true, false, false, false, true, false, true, false];
export const kickStepMs = 250; // Eighth notes at 120 BPM.

export function Rhythm({ steps, setSteps }: {
  steps: boolean[];
  setSteps: Dispatch<SetStateAction<boolean[]>>;
}) {
  const { startLocalPlayback } = useAudioPlayer();
  const [playing, setPlaying] = useState(false);
  const [cursor, setCursor] = useState(-1);
  const [error, setError] = useState(false);
  const stop = useRef<(() => void) | null>(null);
  const pattern = useRef(steps);
  useEffect(() => { pattern.current = steps; }, [steps]);
  useLayoutEffect(() => () => stop.current?.(), []);

  async function toggle() {
    if (stop.current) { stop.current(); return; }
    let ctx: AudioContext;
    try {
      ctx = new AudioContext();
    } catch {
      setError(true);
      return;
    }
    const output = ctx.createGain();
    output.gain.value = 10 ** (8 / 20); // Raise the sequencer output by 8 dB.
    output.connect(ctx.destination);
    let timer: number | undefined;
    let step = 0;
    function tick() {
      setCursor(step);
      if (pattern.current[step]) {
        const kick = ctx.createOscillator();
        const gain = ctx.createGain();
        const now = ctx.currentTime;
        kick.frequency.setValueAtTime(138, now);
        kick.frequency.exponentialRampToValueAtTime(45, now + 0.12);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.32, now + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
        kick.connect(gain).connect(output);
        kick.start(now);
        kick.stop(now + 0.21);
      }
      step = (step + 1) % pattern.current.length;
    }
    function finish() {
      stop.current = null;
      release();
      window.clearInterval(timer);
      output.disconnect();
      void ctx.close();
      setPlaying(false);
      setCursor(-1);
    }
    const release = startLocalPlayback(finish);
    stop.current = finish;
    setError(false);
    setPlaying(true);
    try {
      await ctx.resume();
      if (stop.current !== finish) return;
      tick();
      timer = window.setInterval(tick, kickStepMs);
    } catch {
      if (stop.current !== finish) return;
      finish();
      setError(true);
    }
  }
  return <section className={s.machine} aria-labelledby="kick-heading" aria-describedby="kick-instruction">
    <div className={s.machineTop}><h2 id="kick-heading">Kick sequencer</h2><span>120 BPM</span></div>
    <div className={s.pads} role="group" aria-label="Kick pattern">
      {steps.map((on, i) => <button key={i} aria-label={`Kick on step ${i + 1}`} aria-pressed={on}
        data-current={i === cursor} onClick={() => setSteps(prev => prev.map((v, n) => n === i ? !v : v))}>
        <span className={s.scope} aria-hidden="true" style={{ "--beat-name": `wrapped-beat-${i}` } as CSSProperties}>
          <svg viewBox="0 0 80 100" preserveAspectRatio="none">
            <path vectorEffect="non-scaling-stroke" d={on
              ? "M0 50H3C4 50 4 6 7 6S10 88 14 88S18 24 22 24S27 68 32 68S38 40 44 40S52 54 59 54S68 49 72 50H80"
              : "M0 50H80"} />
          </svg>
        </span>
        <span className={s.keyFace}>{String(i + 1).padStart(2, "0")}</span>
      </button>)}
    </div>
    <p id="kick-instruction" className={s.kickHint}>Press play, then tap the steps to change the rhythm.</p>
    <div className={s.transport}>
      <button className={s.loop} onClick={toggle}><i aria-hidden="true" data-playing={playing} />{playing ? "Stop loop" : "Play loop"}</button>
      <button className={s.reset} onClick={() => setSteps(initialKick)}>Reset pattern</button>
    </div>
    {error && <p role="status">Audio couldn’t start on this device.</p>}
  </section>;
}

export function LightStudy({ original }: { original: boolean }) {
  const [light, setLight] = useState(37);
  function position(surface: HTMLElement, clientX: number) {
    const bounds = surface.getBoundingClientRect();
    setLight(Math.round(Math.max(0, Math.min(1, (clientX - bounds.left) / bounds.width)) * 100));
  }
  return <div className={s.specimen}>
    <div className={s.lightSheet}
      onTouchStart={e => e.stopPropagation()} onTouchEnd={e => e.stopPropagation()}
      onPointerDown={e => {
        if (!e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        position(e.currentTarget, e.clientX);
      }}
      onPointerMove={e => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) position(e.currentTarget, e.clientX);
      }}>
      {original ? <LightSculpture light={light} /> : <RibbonLight light={light} />}
    </div>
    <label className={s.slider}>Drag the light <input aria-label="Light position" type="range" min="0" max="100" value={light} onChange={e => setLight(+e.target.value)} /></label>
  </div>;
}

const demoFiles = [
  { name: "Still working on it", thought: "There’s a part I love. I’m still figuring out what goes around it." },
  { name: "Maybe someday", thought: "I kept this one even though I couldn’t hear where to take it." },
  { name: "Forgot this existed", thought: "I opened an old session and heard the bit that made me save it." },
  { name: "Worth another listen", thought: "Some of these ideas are finding their way back into my music for 2027." },
];

export function Fold() {
  const [open, setOpen] = useState<number | null>(null);
  return <div className={s.demoDesk}>
    <div className={s.fileDrawer} role="group" aria-label="Open a saved idea">
      {demoFiles.map((file, i) => <button key={file.name} aria-pressed={open === i} onClick={() => setOpen(i)}
        style={{ "--file": i } as CSSProperties}>
        <span className={s.fileIcon} aria-hidden="true" />{file.name}
      </button>)}
      <div className={s.folderLip}>Unfinished ideas</div>
    </div>
    <div className={s.rediscovery} aria-live="polite">{open === null
      ? <p>Open a file from the pile.</p>
      : <p key={open}>{demoFiles[open].thought}</p>}</div>
  </div>;
}

export function WebProof() {
  const video = useRef<HTMLVideoElement>(null);
  const [showMotion, setShowMotion] = useState(false);
  const [useAnimatedImage, setUseAnimatedImage] = useState(false);
  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: no-preference)");
    const update = () => setShowMotion(preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    const media = video.current;
    if (!showMotion || useAnimatedImage || !media) return;
    let active = true;
    let startupTimer: number;
    const fallback = () => {
      if (active && !document.hidden) setUseAnimatedImage(true);
    };
    const sync = () => {
      window.clearTimeout(startupTimer);
      if (document.hidden) { media.pause(); return; }
      const startTime = media.currentTime;
      startupTimer = window.setTimeout(() => {
        if (media.paused || media.currentTime === startTime) fallback();
      }, 2000);
      void media.play().catch(fallback);
    };
    media.addEventListener("error", fallback);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      active = false;
      window.clearTimeout(startupTimer);
      media.removeEventListener("error", fallback);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [showMotion, useAnimatedImage]);
  return <div className={s.siteEnvironment} role="img" aria-label="Fragments and dancing dumpster fire in the Broey.net homepage release carousel.">
    <div className={s.siteSurface}>
      <Image unoptimized
        src={showMotion && useAnimatedImage ? "/assets/wrapped/2026/carousel-study-loop.webp?v=3" : "/assets/wrapped/2026/carousel-study.webp?v=3"} alt="" width={1600} height={1184} />
      {showMotion && !useAnimatedImage && <video ref={video} src="/assets/wrapped/2026/carousel-study.mp4?v=3" autoPlay loop muted playsInline
        disablePictureInPicture tabIndex={-1} onPlaying={e => { e.currentTarget.dataset.started = "true"; }} />}
    </div>
  </div>;
}

export function SkyHorizon({ progress, night, stillClouds }: { progress: number; night: boolean; stillClouds: boolean }) {
  const photograph = <Image unoptimized src="/assets/wrapped/2026/skies-dawn.webp" alt="" fill />;
  return <div aria-hidden="true" className={s.skyHorizon} style={{ "--passage": progress } as CSSProperties}>
    <div className={s.cloudDeck}>
      {photograph}
      {night && !stillClouds && <div className={s.cloudForeground}>{photograph}</div>}
      {night && <NightSky />}
    </div>
    <div className={s.horizonGlow} />
  </div>;
}
