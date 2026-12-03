import type { GlobalAudioTrack } from "@/components/audio/useAudioPlayer";

import type { WrappedSurface } from "@/lib/analytics";

export const wrappedDemoTrack = (src: string, wrappedPlaybackSurface: WrappedSurface): GlobalAudioTrack => ({
  title: "Through Open Skies",
  artist: "Broey.",
  src,
  wrappedPlaybackSurface,
  duration: "4:19",
  releaseUrl: "/wrapped/2026?scene=skies",
  playerAccent: "#e8b09a",
});
