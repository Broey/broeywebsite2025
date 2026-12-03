"use client";

import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import type { WrappedSurface } from "@/lib/analytics";
import { trackWrappedEvent } from "@/lib/wrapped-analytics";

export function WrappedJournalOpen() {
  useEffect(() => trackWrappedEvent("wrapped_journal_open", "wrapped_journal", {}), []);
  return null;
}

export function WrappedReleaseLink({ slug, surface, className, children }: {
  slug: string;
  surface: WrappedSurface;
  className?: string;
  children: ReactNode;
}) {
  const trackClick = () => trackWrappedEvent("wrapped_release_click", surface,
    { release_slug: slug, destination_type: "release_page" }, `${surface}:${slug}`);
  return <Link href={`/music/${slug}`} className={className} onClick={trackClick}
    onAuxClick={(event) => { if (event.button === 1) trackClick(); }}>{children}</Link>;
}
