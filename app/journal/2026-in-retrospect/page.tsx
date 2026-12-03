import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { Fragment, isValidElement, type ReactNode } from "react";
import { JournalListen } from "./JournalListen";
import { WrappedJournalOpen, WrappedReleaseLink } from "@/components/analytics/WrappedEngagement";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { influences, songs } from "@/components/field-notes/listening-selection";
import { allowWrappedReview } from "@/lib/wrapped-review";
import { publishedWrappedAudio } from "@/lib/wrapped-publication";
import { createPageMetadata } from "@/content/seo";
import { journalPageMetadata } from "@/content/wrapped-metadata";
import s from "./journal.module.css";

export function generateMetadata(): Metadata {
  return createPageMetadata({ ...journalPageMetadata, indexable: Boolean(publishedWrappedAudio()) });
}
export const dynamic = "force-dynamic";

function articleText(node: ReactNode): string {
  if (typeof node === "string") return node;
  if (Array.isArray(node)) return node.map(articleText).join("");
  if (!isValidElement<{ children?: ReactNode }>(node)) return "";
  const text = articleText(node.props.children);
  return typeof node.type === "string" && ["p", "h3", "li"].includes(node.type) ? `${text}\n` : text;
}

export default async function Retrospective() {
  const published = publishedWrappedAudio();
  if (!published && !allowWrappedReview((await headers()).get("host"))) notFound();
  const master = published?.master ?? "/api/wrapped/2026/master";
  const sections = [
    { id: "introduction", title: "Introduction", body: <>
        <p>I’ve never been particularly consistent about posting, and a lot of what I spent time on in 2026 happened in the background. Alongside making music with people I admire, I spent a lot of my free time building software, making visual art and trying to understand why some tools feel so much easier to work with than others.</p>
        <p>Music is still a big part of who I am. The more time I spent on those other interests this year, the more I started to see them as part of Broey. too. I wanted to share some of what I was doing and what I learned along the way.</p>
    </> },
    { id: "the-music", title: "The music", body: <>
        <p>From <WrappedReleaseLink slug="blu" surface="wrapped_journal">blu.</WrappedReleaseLink> and <WrappedReleaseLink slug="free" surface="wrapped_journal">FREE</WrappedReleaseLink> to <WrappedReleaseLink slug="only-u" surface="wrapped_journal">OnlyU</WrappedReleaseLink> and <WrappedReleaseLink slug="vultures" surface="wrapped_journal">vultures</WrappedReleaseLink>, the records I put out this year reflect a few different sides of my taste.</p>
        <p>I’ve always enjoyed making different kinds of electronic music. I like hearing something unfamiliar and seeing how it might fit into a track of my own. Sometimes I get just as much out of going back to a sound I’ve loved for years and finding a different way to use it.</p>
    </> },
    { id: "collaboration", title: "Collaboration", body: <>
        <h3>From listener to collaborator</h3>
        <p>I remember grinding Rocket League with “Driftless Spirits” playing and wondering how <a href="https://www.monstercat.com/artist/justagent" target="_blank" rel="noreferrer">Just A Gent</a> made that record. I’d been following his music for about a decade by the time we worked together. Watching his sound develop while I was finding my own was a big source of inspiration for me as a producer.</p>
        <p>After all those years of listening, I was suddenly trading ideas with him for OnlyU. It felt pretty surreal. Making that record gave me a different perspective on production, and I carried some of what I learned, and the energy I came away with, into vultures.</p>
        <h3>Years in the making</h3>
        <p><a href="https://music.apple.com/us/artist/sunscrn/1577211494" target="_blank" rel="noreferrer">sunscrn</a> and I met several years ago in the Twitch chat of a producer we both liked. We became friends through music, gaming and other shared interests. Over the years we traded ideas and watched each other find our own sounds.</p>
        <p>When he sent me the original vultures demo, I could hear right away where I could add something. A couple of hours after we started trading ideas, most of the record was there. We still had mixing and polishing to do. It meant a lot to make something together after knowing each other for that long.</p>
        <h3>Finding creative chemistry</h3>
        <p>I love working with other artists when we both hear something in an idea. I can love someone’s music and still have no idea what I’d add to a particular demo. I’m happy to leave it there. I get a lot out of staying in touch and hearing where someone takes their own music, whether we ever end up making a record together.</p>
    </> },
    { id: "learning", title: "Learning", body: <>
        <p>I love the sounds I get out of hardware and the character each instrument brings. Getting started on an unfamiliar one can be slow, though. Between small displays, button combinations and a different way of doing things on each machine, even getting a simple sequence going can send me back to the manual.</p>
        <h3>Why some interfaces just click</h3>
        <p>Part of the reason I bought the Digitakt II was to understand why its workflow felt so natural to me. I spent a lot of time paying attention to what different instruments put right in front of me and what took a few extra steps. That helped me understand why a sequence feels easy to put together on one instrument and takes me longer on another.</p>
        <p>Every instrument has things it does well. I wanted to keep the sounds and quirks I like and find a way to work with them that felt more familiar from one machine to the next.</p>
    </> },
    { id: "building", title: "Building", body: <>
        <p>I started building software because I wanted to get from an idea in my head to something I could hear without having to relearn the basics on each instrument. Some of the ways I already liked working with hardware gave me a place to start.</p>
        <h3>Drum Grid</h3>
        <Image src="/assets/vsts/drum-grid/drum-grid-native-1680x919.png" width={1680} height={919} sizes="(max-width: 700px) 92vw, 704px" alt="Drum Grid plug-in interface" />
        <p>Drum Grid gives me a more accessible way to program my hardware drum machines. I can sketch a rhythm in the grid and route the MIDI to a Drum Rack in Ableton Live. There’s also a MIDI map for the Behringer RD-9, so I have a starting point for using the same grid with that machine.</p>
        <h3>SEQ-16</h3>
        <Image src="/assets/vsts/seq-16/seq-16-native-1530x556.png" width={1530} height={556} sizes="(max-width: 700px) 92vw, 704px" alt="SEQ-16 plug-in interface" />
        <p>The Roland TB-03, SP-404MKII and Digitakt II all approach sequencing differently. SEQ-16 brings some of the things I like about each into a single MIDI sequencer. I wanted a familiar way to put patterns together, one that felt natural to me across different instruments.</p>
        <h3>HARMONY</h3>
        <Image src="/assets/vsts/harmony/harmony-hero-2x.png" width={2120} height={1760} sizes="(max-width: 700px) 92vw, 704px" alt="HARMONY plug-in interface" />
        <p><em>A more intuitive way to turn complex chord structures into more captivating musical ideas.</em></p>
        <p>When I have a chord progression in mind, I want to hear what happens if I change the voicing or try an inversion while the idea is still fresh. HARMONY grew out of wanting to try those choices more easily and hear how they change the feel of a progression.</p>
        <h3>Personalizing technology</h3>
        <p>What interests me about AI-assisted development is having help when I reach the edge of what I know. It can help me understand a technical problem and figure out whether an idea is possible. I still want to make the music and make the decisions about how a tool should work.</p>
        <p>A lot of these projects started with something specific I wanted to do at my desk. I like the idea that more people could adapt the tools they already use to suit how they work. Figuring out how to make an interface feel right has become something I enjoy for its own sake.</p>
    </> },
    { id: "experimentation", title: "Experimentation", body: <>
        <p>I know what I like, and I want the records I put out to feel right for Broey. The hard part is telling when a track needs more work and when I’ve just heard it too many times. Sometimes I’ve listened to a demo so much that I can’t remember what I liked about it in the first place.</p>
        <p>I have a lot of older demos with ideas I still like. Some didn’t fit the sound I had in mind at the time. Others I’d picked apart enough that I’d lost any sense of whether the idea was working. A bit of distance can make it easier to hear what was there in the first place.</p>
        <h3>Creating without expectations</h3>
        <p>Working with hardware away from the DAW has helped me enjoy sitting down to make something without deciding what it needs to become. A demo can stay in the folder and still have been worth making. Sometimes I learn something from it right away. Sometimes I come back to it years later and finally hear where it could go.</p>
    </> },
    { id: "beyond-sound", title: "Beyond sound", body: <>
        <p>I spent more time with visual art this year. I like changing the light or color in an image and seeing how different it feels even though the shapes stay the same. It reminds me of changing a chord or the texture of a sound and hearing the mood of a whole track shift.</p>
        <p>I’ve been playing with motion, light and texture to see what kind of atmosphere they can create. Sometimes that gives me ideas for how sound and visuals might work together. Other times I’m happy to spend time on an image simply because I like where it’s going.</p>
        <p>Music will always be a big part of Broey., but I’m starting to see these other interests as equally valid ways of expressing myself.</p>
    </> },
    { id: "broeynet", title: "Broey.net", body: <>
        <p>I launched Broey.net in August 2026. I’d wanted a place of my own for the music and the other things I make. I also wanted somewhere you could come for one song and stumble into something unexpected.</p>
        <h3>Designed for discovery</h3>
        <p>When I designed the <Link href="/">homepage carousel</Link>, I wanted people to see more than just the release in front of them. As one cover comes forward, the neighboring records give visitors something else to discover.</p>
        <p>I also built in optional personalization to help people find more of what interests them. If someone keeps coming back to my house records, I like the idea of an older track finding its way to them.</p>
        <p>It reminded me of something I’d noticed at my desk. When I can find my way around an instrument by feel, I’m more willing to try something unfamiliar. I’d like someone to feel that comfortable wandering around the site, whether they end up listening to an EP or reading about how I made a sequencer.</p>
    </> },
    { id: "in-rotation", title: "In rotation", body: <>
        <p>As much time as I spend making music, I still spend a lot of time listening to it. Some records make me think differently about production. Others I put on because I feel like hearing them again.</p>
        <h3>On repeat in 2026</h3>
        <p>The first four songs below showed up in my TIDAL Rewind. I rounded out my Wrapped picks with four more I kept coming back to this year.</p>
        <ul className={s.trackList}>
          {songs.map(song => <li key={song.youtubeId}>
            <a href={`https://www.youtube.com/watch?v=${song.youtubeId}`} target="_blank" rel="noreferrer">{song.title}</a> by {song.artist}
          </li>)}
        </ul>
        <h3>Artists I keep coming back to</h3>
        <p>{influences.map(({ id, name }, index) => <Fragment key={id}>
          {index > 0 && (index === influences.length - 1 ? ", and " : ", ")}
          <a href={`https://www.deezer.com/artist/${id}`} target="_blank" rel="noreferrer">{name}</a>
        </Fragment>)} are some of the artists whose music continues to inspire me year after year.</p>
    </> },
    { id: "looking-ahead", title: "Looking ahead", body: <>
        <p>I’ve been opening up some older demos again. I can hear what I was reaching for in those sessions, and some of those ideas still feel like me. I know more about production now, and I have a clearer sense of my taste and the sound I want for Broey. That makes it easier to hear what I’d keep and what I might do differently today.</p>
        <p>Going into 2027, I’m excited to see where I can take that sound. I’m just as curious about what I’ll find spending more time with visuals, software and the other things I’ve enjoyed making this year. I’m getting more comfortable figuring that out as I go.</p>
    </> },
    { id: "through-open-skies", title: "Through Open Skies", body: <>
        <p>I wanted to end this look back with a little of what’s ahead. Through Open Skies is the unreleased track that closes <Link href="/wrapped/2026?scene=skies">Wrapped</Link>. I saved the full track for this experience, and you can listen to it here too.</p>
        <JournalListen src={master} />
        <p>Thanks for taking the time to read this, and for listening along the way.</p>
        <p>Broey.</p>
    </> },
  ];
  const manuscript = sections.map(({ title, body }) => `${title}\n${articleText(body)}`).join("\n");
  const words = manuscript.match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
  const minutes = Math.ceil(words / 220);
  return <article className={s.article}>
    <WrappedJournalOpen />
    <header><p>Broey. / Journal</p><h1>A year in retrospect.</h1><span>2026 · By Broey. · {minutes} min read</span></header>
    <nav className={s.contents} aria-label="Article contents">
      <h2>Contents</h2><ol>{sections.map(section => <li key={section.id}><a href={`#${section.id}`}>{section.title}</a></li>)}</ol>
    </nav>
    {sections.map((section, index) => <section key={section.id} aria-labelledby={section.id}>
      <h2 id={section.id} tabIndex={-1}><small>{String(index + 1).padStart(2,"0")}</small> {section.title}</h2>
      {section.body}
    </section>)}
    <Link href="/wrapped/2026">Back to Wrapped</Link>
  </article>;
}
