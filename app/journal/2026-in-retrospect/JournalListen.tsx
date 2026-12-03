"use client";

import { useAudioPlayer } from "@/components/audio/useAudioPlayer";
import { wrappedDemoTrack } from "@/components/field-notes/soundtrack";

export function JournalListen({ src }: { src: string }) {
  const player = useAudioPlayer();
  const selected = player.currentTrack?.src === src;
  return <button type="button" onClick={() => {
    if (selected && !player.hasError) player.togglePlayback();
    else player.playTrack(wrappedDemoTrack(src, "wrapped_journal"));
  }}>{selected && player.isPlaying ? "Pause Through Open Skies" : "Play Through Open Skies"}</button>;
}
