import type { GlobalAudioTrack } from "@/components/audio/useAudioPlayer";

export const wrappedDemoTrack = (src: string): GlobalAudioTrack => ({
  title: "Through Open Skies",
  artist: "Broey.",
  src,
  duration: "4:19",
  releaseUrl: "/wrapped/2026?scene=skies",
  playerAccent: "#e8b09a",
});
