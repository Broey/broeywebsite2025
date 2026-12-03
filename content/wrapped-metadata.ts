import type { PageMetadataDefinition } from "./page-metadata";

export const wrappedPageMetadata = {
  title: "Broey. Wrapped 2026",
  description: "Behind the records, instruments and experiments Broey. made in 2026.",
  path: "/wrapped/2026",
  lastModified: "2026-12-04",
  absoluteTitle: true,
  image: {
    url: "/assets/brand/broey-headshot-2025.jpg",
    width: 1440,
    height: 1800,
    alt: "Broey. in blue studio light",
  },
} as const satisfies PageMetadataDefinition;

export const journalPageMetadata = {
  title: "2026 in retrospect",
  description: "Broey. on a year of records, collaboration, software and visual experiments.",
  path: "/journal/2026-in-retrospect",
  lastModified: "2026-12-04",
  image: wrappedPageMetadata.image,
} as const satisfies PageMetadataDefinition;
