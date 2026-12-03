import Image from "next/image";
import { useRef, useState, type RefObject } from "react";
import { Icon } from "./Icon";
import type { RecordSleeve } from "./notes";
import s from "./collaboration.module.css";

export const stories = [
  {
    slug: "only-u",
    artist: "Just A Gent",
    origin: "I remember grinding Rocket League with “Driftless Spirits” playing, wondering how Just A Gent made that record.",
    turningPoint: "After more than a decade of listening to his music, I was trading ideas with him for a record of our own. It felt surreal.",
    next: "A decade later",
    reflection: "Who said don’t meet your idols?",
  },
  {
    slug: "vultures",
    artist: "sunscrn",
    origin: "We met in the Twitch chat of a producer we both loved. Music and gaming turned us into friends.",
    turningPoint: "We’d traded ideas for years. Then he sent me a demo and it clicked. A couple of hours later, we had most of the record.",
    next: "Years later",
    reflection: "Sometimes the creative process takes a couple of hours, but everything that made it possible took years.",
  },
] as const;

type Moment = 1 | 2 | 3;
type Position = { slug: string; moment: Moment };

export function ArtistChapter({ record, heading }: {
  record: RecordSleeve;
  heading: RefObject<HTMLHeadingElement | null>;
}) {
  const [revealed, setRevealed] = useState(false);
  const story = stories.find(item => item.slug === record.slug);
  if (!story) return null;

  return <section className={`${s.spread} ${s.single}`} data-artist={record.slug}
    data-revealed={revealed} aria-labelledby="artist-title">
    <div className={s.environment} aria-hidden="true">
      <div className={s.exposure} data-sleeve={record.slug}>
        <Image src={record.cover} alt="" fill sizes="(max-width:700px) max(190vw, 175svh), 155vw" loading="eager" />
      </div>
    </div>
    <header className={s.heading}>
      <p className={s.folio}>Collaboration</p>
      <h1 id="artist-title" ref={heading} tabIndex={-1}>{revealed ? record.title : story.artist}</h1>
      {revealed && <p className={s.credit}>Broey. × {story.artist}</p>}
    </header>
    <div className={s.reading}>
      <div id="artist-story" aria-live="polite" aria-atomic="true">
        {revealed ? <div>
          <span className={s.srOnly}>{record.title}. </span>
          <p className={s.detail}>{story.turningPoint}</p>
          <p className={s.closing}>{story.reflection}</p>
        </div> : <p className={s.opening}>{story.origin}</p>}
      </div>
      <button className={s.reveal} aria-controls="artist-story" onClick={() => setRevealed(!revealed)}>
        {revealed ? "Back to the story" : "Reveal the record"}<Icon kind={revealed ? "previous" : "next"} />
      </button>
    </div>
  </section>;
}

export function CollaborationStories({ records, heading }: {
  records: RecordSleeve[];
  heading: RefObject<HTMLHeadingElement | null>;
}) {
  const available = stories.flatMap(story => {
    const record = records.find(item => item.slug === story.slug);
    return record ? [{ ...story, record }] : [];
  });
  const [position, setPosition] = useState<Position | null>(null);
  const artists = useRef<HTMLDivElement>(null);
  const story = available.find(item => item.slug === position?.slug);
  const moment = story && position ? position.moment : 0;

  function back() {
    if (!position) return;
    if (position.moment === 1) {
      artists.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus({ preventScroll: true });
      setPosition(null);
    } else {
      setPosition({ ...position, moment: position.moment === 3 ? 2 : 1 });
    }
  }

  return <section className={s.spread} data-artist={story?.slug} data-moment={moment} aria-labelledby="collaboration-title">
    <div className={s.environment} aria-hidden="true">
      {available.map(item => <div key={item.slug} className={s.exposure} data-sleeve={item.slug}
        data-visible={!story || story.slug === item.slug}>
        <Image src={item.record.cover} alt="" fill sizes="(max-width:700px) max(190vw, 175svh), 155vw" loading="eager" />
      </div>)}
    </div>
    <header className={s.heading}>
      <p className={s.folio}>Collaboration</p>
      <h1 id="collaboration-title" tabIndex={-1} ref={heading}>How we met.</h1>
    </header>
    <div className={s.story}>
      <div className={s.artists} role="group" aria-label="Choose a story" ref={artists}>
        {available.map(item => <button key={item.slug} aria-pressed={story?.slug === item.slug}
          aria-controls="collaboration-moment" onClick={() => setPosition({ slug: item.slug, moment: 1 })}>
          {item.artist}<Icon kind="outward" />
        </button>)}
      </div>
      <div className={s.passage} id="collaboration-moment" aria-live="polite" aria-atomic="true">
        {story ? <div key={story.slug + moment}>
          <p className={s.legend}><span className={s.srOnly}>{story.artist}, </span>0{moment} / 03 <i /> {moment === 1 ? "How it started" : moment === 2 ? "Making music" : "The record"}</p>
          {moment === 3 ? <>
            <h2>{story.record.title}</h2>
            <p className={s.credit}>Broey. × {story.artist}</p>
            <p className={s.reflection}>{story.reflection}</p>
          </> : <p className={s.prose}>{moment === 1 ? story.origin : story.turningPoint}</p>}
        </div> : <div>
          <p className={s.legend}>Choose a story</p>
          <p className={s.intro}>{available.length === 2 ? <>One record came from years of listening.<br />The other came from years of friendship.</> : "The stories behind the records we made together."}</p>
        </div>}
      </div>
      {story && position && <div className={s.turns} role="group" aria-label="Story controls">
        <button onClick={back}><Icon kind="previous" />Back</button>
        <button onClick={() => setPosition({ slug: story.slug, moment: moment === 1 ? 2 : moment === 2 ? 3 : 1 })}>
          {moment === 1 ? story.next : moment === 2 ? "Reveal the record" : "Replay story"}<Icon kind="next" />
        </button>
      </div>}
    </div>
  </section>;
}
