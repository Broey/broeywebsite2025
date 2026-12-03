import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { releases } from "@/content/releases";
import { isPublishedRelease } from "@/content/release-filters";
import { createPageMetadata } from "@/content/seo";
import { wrappedPageMetadata } from "@/content/wrapped-metadata";
import { allowWrappedReview } from "@/lib/wrapped-review";
import { FieldNotes } from "@/components/field-notes/FieldNotes";
import { publishedWrappedAudio } from "@/lib/wrapped-publication";
import { editionChapters, initialScene } from "@/components/field-notes/notes";

export const dynamic = "force-dynamic";
export function generateMetadata(): Metadata {
  return createPageMetadata({ ...wrappedPageMetadata, indexable: Boolean(publishedWrappedAudio()) });
}

export default async function WrappedPage({
  searchParams,
}: {
  searchParams: Promise<{ scene?: string; ahead?: string; sculpture?: string; ending?: string; clouds?: string; listening?: string; collaboration?: string; motion?: string }>;
}) {
  const published = publishedWrappedAudio();
  const localReview = !published && allowWrappedReview((await headers()).get("host"));
  if (!published && !localReview) notFound();
  const soundtrack = published || { mix: process.env.WRAPPED_MIX_PATH ? "/api/wrapped/2026/mix" : null, master: "/api/wrapped/2026/master" };
  const { scene, ahead, sculpture, ending, clouds, listening, collaboration, motion } = await searchParams;
  const records = ["blu", "free", "only-u", "vultures"].flatMap((slug) => {
    const entry = releases.find((release) => release.slug === slug && isPublishedRelease(release));
    return entry?.coverImage
      ? [{ slug, title: entry.title, artist: entry.artistName || "Broey.", cover: entry.coverImage, audio: entry.audio?.tracks[0]?.src }]
      : [];
  });

  const originalEnding = localReview && ending === "original";
  const chapters = editionChapters(records, localReview && (collaboration === "original" || collaboration === "stories"), localReview ? ahead : undefined);
  return <FieldNotes baselineMotion={localReview && motion === "baseline"} chapters={chapters} separatedFallback={localReview && collaboration === "separated"} originalCollaboration={localReview && collaboration === "original"} originalListening={localReview && listening === "original"} nightEnding={!originalEnding} stillClouds={localReview && clouds === "still"} originalSculpture={localReview && sculpture === "original"} soundtrack={soundtrack} initial={initialScene(chapters, scene)} records={records} />;
}
