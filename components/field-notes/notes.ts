export type RecordSleeve = { title: string; slug: string; artist: string; cover: string; audio?: string };

const combinedCollaboration = { id: "collaboration", label: "Collaboration", title: "How we met.", text: "Choose an artist to reveal the record." } as const;

const originalAhead = {
  id: "ahead", artwork: "sky", label: "Looking ahead", title: "Still", emphasis: "figuring it out.",
  paragraphs: [
    "I'm revisiting old ideas, exploring new ones and discovering what else Broey. can become.",
    "Thanks for being part of it.",
    "Before you go, there's one more thing.",
  ],
} as const;

const studioAhead = {
  id: "ahead", artwork: "studio", label: "Looking ahead", title: "There's more to explore.",
  paragraphs: [
    "I'm going into 2027 with a better understanding of my sound, new ways to create and a curiosity for what Broey. can become.",
    "Thanks for being part of the journey.",
    "Before you go, one more thing.",
  ],
} as const;

const notes = [
  { id: "cover", label: "Cover", title: "wrapped.", text: "I didn’t post much this year. Here’s what I was making." },
  { id: "music", label: "The records", title: "These made it out.", text: "" },
  { id: "just-a-gent", label: "Just A Gent", title: "Just A Gent", text: "", release: "only-u" },
  { id: "sunscrn", label: "sunscrn", title: "sunscrn", text: "", release: "vultures" },
  { id: "learning", label: "Concepts", title: "Let it loop.", text: "I love the sounds I get from hardware, but learning a new instrument isn't always straightforward. Without a screen to guide me, even building a simple sequence can send me searching through a manual." },
  { id: "workflow", label: "At my desk", title: "What makes an instrument intuitive?", text: "I spent a lot of time exploring hardware this year, not just for the sounds, but to understand how different interfaces influence the way I create.", secondParagraph: "I wanted to spend less time figuring out how things worked and more time making things with them." },
  { id: "building", label: "The instruments", title: "So I made these.", text: "Rather than adapting my creative process to every new instrument, I started building software that could adapt to mine.", secondParagraph: "I wanted to simplify complex musical concepts and spend more time exploring ideas without interrupting my creative flow." },
  { id: "experimentation", label: "The demos", title: "My demo folder.", text: "I start more songs than I release. Sometimes I can’t tell if an idea needs one more session or a year hidden away." },
  { id: "visuals", label: "Beyond sound", title: "Same shape. Different light.", text: "This year, I found myself exploring light and color the same way I explore sound — discovering how subtle changes can completely transform the way something feels. Try it." },
  {
    id: "website", label: "Broey.net", title: "Designed for", emphasis: "discovery.",
    text: "in August, I wanted to build more than a home for my music. I designed an experience that could adapt to the interests of the people exploring it.",
    secondParagraph: "Somewhere you could come for one song and stumble into something unexpected.",
  },
  { id: "rotation", label: "Top songs", title: "On repeat.", text: "Eight songs I had in rotation this year." },
  { id: "influences", label: "Influences", title: "In good company.", text: "Some familiar names that continue to influence the way I think about music, production and creative expression." },
  {
    id: "ahead", artwork: "editorial", label: "Looking ahead", title: "There's more", emphasis: "to explore.",
    paragraphs: [
      "I'm going into 2027 with a better understanding of my sound, new ways to create and a clearer sense of where I want to take Broey.",
      "Thanks for being part of it.",
      "Before you go, one more thing.",
    ],
  },
  { id: "skies", label: "Exclusive first listen", title: "Through Open Skies", text: "I went back to an old demo late this year and reworked it. I saved the full track for this moment. Thanks for sticking around to hear it." },
] as const;

export type ChapterNote = (typeof notes)[number] | typeof combinedCollaboration | typeof originalAhead | typeof studioAhead;

export function editionChapters(records: RecordSleeve[], combined: boolean, aheadVersion?: string): ChapterNote[] {
  const chapters: ChapterNote[] = [];
  for (const note of notes) {
    if (note.id === "ahead" && aheadVersion === "original") chapters.push(originalAhead);
    else if (note.id === "ahead" && aheadVersion === "studio") chapters.push(studioAhead);
    else if (!("release" in note)) chapters.push(note);
    else if (combined) {
      if (note.id === "just-a-gent") chapters.push(combinedCollaboration);
    } else if (records.some(record => record.slug === note.release)) chapters.push(note);
  }
  return chapters;
}

export function initialScene(chapters: ChapterNote[], scene?: string) {
  const index = chapters.findIndex(note => note.id === scene);
  if (index >= 0) return index;
  if (scene === "collaboration") return Math.max(0, chapters.findIndex(note => "release" in note));
  if (scene === "just-a-gent" || scene === "sunscrn") return Math.max(0, chapters.findIndex(note => note.id === "collaboration"));
  return 0;
}
