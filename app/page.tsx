import Link from "next/link";
import { publishedWrappedAudio } from "@/lib/wrapped-publication";
import type { Metadata } from "next";
export const dynamic = "force-dynamic";
import { HomepageMusicArchiveSection } from "@/components/sections/HomepageMusicArchiveSection";
import { MusicCarouselHero } from "@/components/sections/MusicCarouselHero";
import { PressMentionsPreview } from "@/components/sections/PressMentionsPreview";
import { staticPageMetadata } from "@/content/page-metadata";
import { createPageMetadata } from "@/content/seo";
import {
  createWebsiteStructuredData,
  serializeJsonLd,
} from "@/content/structured-data";

export const metadata: Metadata = createPageMetadata(staticPageMetadata.home);

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(createWebsiteStructuredData()),
        }}
      />
      <MusicCarouselHero />
      {publishedWrappedAudio() && (
        <aside className="inner-page py-8" aria-label="Artist retrospective">
          <Link href="/wrapped/2026" className="block rounded-xl border border-white/15 bg-[#191820] px-6 py-5 hover:border-[#b6abff]">
            <strong className="block text-2xl tracking-tight">Broey. Wrapped 2026</strong>
            <span className="text-base text-[#c9c4d9]">Explore the year</span>
          </Link>
        </aside>
      )}
      <HomepageMusicArchiveSection />
      <PressMentionsPreview />
    </>
  );
}
