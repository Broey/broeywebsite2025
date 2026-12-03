"use client";

import { flushSync } from "react-dom";
import { usePathname } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { GlobalAudioPlayer } from "@/components/audio/GlobalAudioPlayer";
import { OnlyUPlaylistPrompt } from "@/components/audio/OnlyUPlaylistPrompt";
import { PlaylistPromptVisibility } from "@/components/audio/PlaylistPromptVisibility";
import { onlyUCampaign } from "@/content/only-u-campaign";
import { PlaylistPromptSession } from "@/lib/playlist-prompt";
import {
  AudioPlayerContext,
  type AudioPlayerContextValue,
  type GlobalAudioQueue,
  type GlobalAudioTrack,
} from "@/components/audio/useAudioPlayer";
import { trackEvent } from "@/lib/analytics";
import { playedWholeWrappedTrack, trackWrappedEvent } from "@/lib/wrapped-analytics";
import { AudioAnalyticsSession, type AudioAnalyticsEventName } from "@/lib/audio-analytics";
import { RecommendationPlaybackAttribution, type RecommendationContext } from "@/lib/recommendation-analytics";
import { useMusicPreferenceStore } from "@/components/music/MusicPreferencesProvider";

const DEFAULT_VOLUME = 0.7;
const VOLUME_STORAGE_KEY = "broey-audio-volume";
const clampVolume = (value: number) => Math.min(Math.max(value, 0), 1);

const parseDuration = (duration?: string) => {
  if (!duration) {
    return 0;
  }

  const parts = duration.split(":").map((part) => Number(part));

  if (parts.some((part) => Number.isNaN(part))) {
    return 0;
  }

  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }

  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }

  return 0;
};

const normalizeQueue = (queue: GlobalAudioQueue, activeIndex = queue.activeIndex) => ({
  ...queue,
  activeIndex: Math.min(Math.max(activeIndex, 0), Math.max(queue.tracks.length - 1, 0)),
  tracks: queue.tracks.map((track) => ({
    ...track,
    artwork: track.artwork ?? queue.queueArtwork,
    releaseUrl: track.releaseUrl ?? queue.releaseUrl,
    playerAccent: track.playerAccent ?? queue.playerAccent,
  })),
});

export function AudioPlayerProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const musicPreferences = useMusicPreferenceStore();
  const intentionalPlayRef = useRef<string | undefined>(undefined);
  const audioRef = useRef<HTMLAudioElement>(null);
  const stopLocalPlaybackRef = useRef<(() => void) | null>(null);
  const continuePlaybackRef = useRef(false);
  const previousPathnameRef = useRef(pathname);
  const previousVolumeRef = useRef(DEFAULT_VOLUME);
  const [audioAnalyticsSession] = useState(() => new AudioAnalyticsSession());
  const [recommendationAttribution] = useState(() => new RecommendationPlaybackAttribution());
  const [playlistPromptSession] = useState(() => new PlaylistPromptSession());
  const [playlistPromptTrack, setPlaylistPromptTrack] = useState<string>();
  const [currentQueue, setCurrentQueue] = useState<GlobalAudioQueue>();
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [hasEnded, setHasEnded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [hasMetadata, setHasMetadata] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [pendingPlay, setPendingPlay] = useState(false);
  const [volume, setVolume] = useState(DEFAULT_VOLUME);

  const activeIndex = currentQueue?.activeIndex ?? 0;
  const currentTrack = currentQueue?.tracks[activeIndex];
  const queueLength = currentQueue?.tracks.length ?? 0;
  const canGoPrevious = queueLength > 1 && activeIndex > 0;
  const canGoNext = queueLength > 1 && activeIndex < queueLength - 1;
  const fallbackDuration = useMemo(() => parseDuration(currentTrack?.duration), [currentTrack?.duration]);
  const currentTrackKey = currentTrack
    ? `${currentQueue?.queueId ?? "single"}:${currentTrack.src}`
    : "";

  const rememberIntentionalPlayback = useCallback(() => {
    if (intentionalPlayRef.current !== currentTrackKey) return;
    intentionalPlayRef.current = undefined;
    musicPreferences.played(currentTrack?.analytics?.release_slug,
      recommendationAttribution.properties(currentTrackKey).playback_trigger);
  }, [currentTrackKey, currentTrack, musicPreferences, recommendationAttribution]);

  const trackAudioEvent = useCallback((eventName: AudioAnalyticsEventName) => {
    if (!currentTrack?.analytics) {
      return;
    }

    trackEvent(eventName, { ...currentTrack.analytics, ...recommendationAttribution.properties(currentTrackKey) });
  }, [currentTrack, currentTrackKey, recommendationAttribution]);

  const rememberRecommendationNavigation = useCallback((context: RecommendationContext) => {
    recommendationAttribution.rememberNavigation(context);
  }, [recommendationAttribution]);

  useEffect(() => { recommendationAttribution.visit(pathname); }, [pathname, recommendationAttribution]);

  const dismissPlaylistPrompt = useCallback(() => {
    setPlaylistPromptTrack(undefined);
    trackEvent("playlist_prompt_dismiss", { release_slug: onlyUCampaign.slug, source_surface: "playlist_prompt" });
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      let savedVolume: string | null = null;
      try { savedVolume = window.localStorage.getItem(VOLUME_STORAGE_KEY); } catch { /* Keep the default when storage is blocked. */ }
      const parsedVolume = savedVolume === null ? DEFAULT_VOLUME : Number(savedVolume);
      const nextVolume = Number.isFinite(parsedVolume) ? clampVolume(parsedVolume) : DEFAULT_VOLUME;
      const nextMuted = nextVolume === 0;

      previousVolumeRef.current = nextVolume > 0 ? nextVolume : DEFAULT_VOLUME;
      setVolume(nextVolume);
      setIsMuted(nextMuted);

      if (audioRef.current) {
        audioRef.current.volume = nextVolume;
        audioRef.current.muted = nextMuted;
      }
    });

    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    document.body.classList.toggle("has-global-player", Boolean(currentQueue));

    return () => {
      document.body.classList.remove("has-global-player");
    };
  }, [currentQueue]);

  useEffect(() => {
    const audio = audioRef.current;

    if (!audio) {
      return;
    }

    audio.volume = volume;
    audio.muted = isMuted;
  }, [isMuted, volume]);

  const stopLocalPlayback = useCallback(() => {
    const stop = stopLocalPlaybackRef.current;
    stopLocalPlaybackRef.current = null;
    stop?.();
  }, []);

  const requestPlayback = useCallback((audio: HTMLAudioElement) => {
    stopLocalPlayback();
    setIsLoading(audio.readyState < HTMLMediaElement.HAVE_FUTURE_DATA);

    return audio.play().then(() => {
      if (audio.paused || audio.ended) {
        setIsPlaying(false);
        return;
      }

      setIsPlaying(true);
      setIsLoading(false);
      setHasEnded(false);
      rememberIntentionalPlayback();
      // play() may resolve without a new playing event when the same source is active.
      if (recommendationAttribution.properties(currentTrackKey).playback_trigger) {
        audioAnalyticsSession.start(currentTrackKey).forEach(trackAudioEvent);
      }
    }).catch(() => {
      continuePlaybackRef.current = false;
      setIsPlaying(false);
      setIsLoading(false);
    });
  }, [audioAnalyticsSession, currentTrackKey, recommendationAttribution, trackAudioEvent, rememberIntentionalPlayback, stopLocalPlayback]);

  useEffect(() => {
    if (previousPathnameRef.current === pathname) {
      return;
    }

    previousPathnameRef.current = pathname;

    if (!continuePlaybackRef.current || !currentTrack) {
      return;
    }

    const resumeIfInterrupted = () => {
      const audio = audioRef.current;

      if (
        continuePlaybackRef.current &&
        audio &&
        audio.paused &&
        !audio.ended
      ) {
        void requestPlayback(audio);
      }
    };
    const frame = requestAnimationFrame(resumeIfInterrupted);
    const followUp = window.setTimeout(resumeIfInterrupted, 250);

    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(followUp);
    };
  }, [currentTrack, pathname, requestPlayback]);

  const playPendingTrack = useCallback(() => {
    const audio = audioRef.current;

    if (!pendingPlay || !currentTrack || !audio) {
      return;
    }

    if (audio.readyState < HTMLMediaElement.HAVE_METADATA) {
      setIsLoading(true);
      return;
    }

    audio.volume = volume;
    audio.muted = isMuted;

    requestPlayback(audio).finally(() => {
      setPendingPlay(false);
    });
  }, [currentTrack, isMuted, pendingPlay, requestPlayback, volume]);

  useEffect(() => {
    playPendingTrack();
  }, [playPendingTrack]);

  const playQueue = useCallback((queue: GlobalAudioQueue, startIndex = queue.activeIndex, recommendation?: RecommendationContext, waitForMetadata = true) => {
    if (!queue.tracks.length) {
      return;
    }

    stopLocalPlayback();
    const audio = audioRef.current;
    const nextQueue = normalizeQueue(queue, startIndex);
    const nextTrack = nextQueue.tracks[nextQueue.activeIndex];
    intentionalPlayRef.current = `${nextQueue.queueId}:${nextTrack.src}`;
    if (recommendationAttribution.select(`${nextQueue.queueId}:${nextTrack.src}`, nextTrack.analytics?.release_slug, pathname, recommendation)) {
      audioAnalyticsSession.reset();
    }
    const isSameTrack =
      currentQueue?.queueId === nextQueue.queueId &&
      currentQueue?.activeIndex === nextQueue.activeIndex &&
      currentTrack?.src === nextTrack.src;

    if (isSameTrack && audio && hasEnded) {
      audio.currentTime = 0;
      setCurrentTime(0);
    }

    continuePlaybackRef.current = true;
    setCurrentQueue(nextQueue);
    setHasEnded(false);
    setHasError(false);
    setPendingPlay(waitForMetadata);
  }, [currentQueue?.activeIndex, currentQueue?.queueId, currentTrack?.src, hasEnded, pathname, recommendationAttribution, audioAnalyticsSession, stopLocalPlayback]);

  const playTrack = useCallback((track: GlobalAudioTrack) => {
    // Commit the source before playing, while the initiating user gesture is active.
    flushSync(() => playQueue({
      queueId: track.src,
      queueTitle: track.title,
      queueArtist: track.artist,
      queueArtwork: track.artwork,
      releaseUrl: track.releaseUrl,
      playerAccent: track.playerAccent,
      playContext: "single",
      tracks: [track],
      activeIndex: 0,
    }, 0, undefined, false));
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.error) audio.load();
    void audio.play().catch((error: DOMException) => {
      if (error.name === "AbortError" || audio.getAttribute("src") !== track.src) return;
      continuePlaybackRef.current = false;
      setIsLoading(false);
      setHasError(true);
    });
  }, [playQueue]);

  const setActiveQueueIndex = useCallback((nextIndex: number, shouldPlay = true, trigger: "automatic" | "queue_selection" = "queue_selection") => {
    if (!currentQueue) {
      return;
    }

    const safeIndex = Math.min(Math.max(nextIndex, 0), currentQueue.tracks.length - 1);

    if (safeIndex === currentQueue.activeIndex) {
      return;
    }

    recommendationAttribution.advance(`${currentQueue.queueId}:${currentQueue.tracks[safeIndex].src}`, trigger);
    intentionalPlayRef.current = trigger === "queue_selection"
      ? `${currentQueue.queueId}:${currentQueue.tracks[safeIndex].src}` : undefined;

    setCurrentQueue({
      ...currentQueue,
      activeIndex: safeIndex,
    });
    setHasEnded(false);
    setHasError(false);

    if (shouldPlay) {
      continuePlaybackRef.current = true;
      setPendingPlay(true);
    }
  }, [currentQueue, recommendationAttribution]);

  const playNext = useCallback(() => {
    if (!canGoNext) {
      return;
    }

    setActiveQueueIndex(activeIndex + 1);
  }, [activeIndex, canGoNext, setActiveQueueIndex]);

  const playPrevious = useCallback(() => {
    if (!canGoPrevious) {
      return;
    }

    setActiveQueueIndex(activeIndex - 1);
  }, [activeIndex, canGoPrevious, setActiveQueueIndex]);

  const pausePlayback = useCallback(() => {
    continuePlaybackRef.current = false;
    setPendingPlay(false);
    audioRef.current?.pause();
    setIsPlaying(false);
    setIsLoading(false);
  }, []);

  const startLocalPlayback = useCallback((stop: () => void) => {
    stopLocalPlayback();
    pausePlayback();
    stopLocalPlaybackRef.current = stop;
    return () => {
      if (stopLocalPlaybackRef.current === stop) stopLocalPlaybackRef.current = null;
    };
  }, [pausePlayback, stopLocalPlayback]);

  const togglePlayback = useCallback((recommendation?: RecommendationContext) => {
    const audio = audioRef.current;

    if (!audio || hasError || !currentTrack) {
      return;
    }

    if (!audio.paused && !audio.ended) {
      continuePlaybackRef.current = false;
      audio.pause();
      setIsPlaying(false);
      setIsLoading(false);
      return;
    }

    if (recommendationAttribution.resume(currentTrackKey, currentTrack.analytics?.release_slug, pathname, recommendation)) {
      audioAnalyticsSession.reset();
    }
    // A manual resume of an automatically advanced track is an intentional choice.
    if (recommendationAttribution.properties(currentTrackKey).playback_trigger === "automatic") {
      recommendationAttribution.advance(currentTrackKey, "queue_selection");
    }
    intentionalPlayRef.current = currentTrackKey;

    if (hasEnded) {
      audio.currentTime = 0;
      setCurrentTime(0);
      setHasEnded(false);
    }

    audio.volume = volume;
    audio.muted = isMuted;

    continuePlaybackRef.current = true;
    void requestPlayback(audio);
  }, [currentTrack, currentTrackKey, hasEnded, hasError, isMuted, requestPlayback, volume, pathname, recommendationAttribution, audioAnalyticsSession]);

  const seekTo = useCallback((time: number) => {
    const audio = audioRef.current;

    if (!audio || Number.isNaN(time)) {
      return;
    }

    audio.currentTime = time;
    setCurrentTime(time);
    setHasEnded(false);
  }, []);

  const setPlayerVolume = useCallback((nextVolume: number) => {
    const normalizedVolume = clampVolume(nextVolume);

    setVolume(normalizedVolume);
    try { window.localStorage.setItem(VOLUME_STORAGE_KEY, String(normalizedVolume)); } catch { /* Volume still works in memory. */ }

    if (normalizedVolume > 0) {
      previousVolumeRef.current = normalizedVolume;
      setIsMuted(false);
    } else {
      setIsMuted(true);
    }
  }, []);

  const toggleMute = useCallback(() => {
    if (isMuted) {
      const restoredVolume = previousVolumeRef.current || DEFAULT_VOLUME;

      setVolume(restoredVolume);
      setIsMuted(false);
      try { window.localStorage.setItem(VOLUME_STORAGE_KEY, String(restoredVolume)); } catch { /* Volume still works in memory. */ }
      return;
    }

    if (volume > 0) {
      previousVolumeRef.current = volume;
    }

    setIsMuted(true);
  }, [isMuted, volume]);

  const value = useMemo<AudioPlayerContextValue>(() => ({
    currentQueue,
    currentTrack,
    activeIndex,
    currentTime,
    duration,
    fallbackDuration,
    hasEnded,
    hasError,
    hasMetadata,
    isLoading,
    isMuted,
    isPlaying,
    volume,
    canGoNext,
    canGoPrevious,
    playTrack,
    playQueue,
    rememberRecommendationNavigation,
    playNext,
    playPrevious,
    seekTo,
    setPlayerVolume,
    toggleMute,
    pausePlayback,
    startLocalPlayback,
    togglePlayback,
  }), [
    currentQueue,
    currentTrack,
    activeIndex,
    currentTime,
    duration,
    fallbackDuration,
    hasEnded,
    hasError,
    hasMetadata,
    isLoading,
    isMuted,
    isPlaying,
    volume,
    canGoNext,
    canGoPrevious,
    playTrack,
    playQueue,
    rememberRecommendationNavigation,
    playNext,
    playPrevious,
    seekTo,
    setPlayerVolume,
    toggleMute,
    pausePlayback,
    startLocalPlayback,
    togglePlayback,
  ]);

  return (
    <AudioPlayerContext.Provider value={value}>
      <PlaylistPromptVisibility.Provider value={Boolean(playlistPromptTrack && playlistPromptTrack === currentTrackKey)}>{children}</PlaylistPromptVisibility.Provider>
      <audio
        ref={audioRef}
        src={currentTrack?.src}
        preload={pendingPlay ? "auto" : "metadata"}
        data-broey-global-audio
        onPlay={(event) => {
          if (!event.currentTarget.paused) stopLocalPlayback();
        }}
        onLoadStart={() => {
          setPlaylistPromptTrack(undefined);
          setCurrentTime(0);
          setDuration(fallbackDuration);
          setHasEnded(false);
          setHasError(false);
          setHasMetadata(false);
          setIsLoading(Boolean(currentTrack));
          setIsPlaying(false);
        }}
        onLoadedMetadata={(event) => {
          const mediaDuration = event.currentTarget.duration;

          if (Number.isFinite(mediaDuration)) {
            setDuration(mediaDuration);
          }

          setHasMetadata(true);
          setIsLoading(false);
          playPendingTrack();
        }}
        onCanPlay={() => {
          setIsLoading(false);
          playPendingTrack();
        }}
        onWaiting={() => setIsLoading(true)}
        onPlaying={() => {
          if (currentTrack?.wrappedPlaybackSurface) {
            trackWrappedEvent("wrapped_track_play", currentTrack.wrappedPlaybackSurface, { track_slug: "through-open-skies" });
          }
          rememberIntentionalPlayback();
          playlistPromptSession.interrupt();
          setIsPlaying(true);
          setIsLoading(false);
          setHasEnded(false);
          audioAnalyticsSession
            .start(currentTrackKey)
            .forEach(trackAudioEvent);
        }}
        onPause={() => {
          playlistPromptSession.interrupt();
          setIsPlaying(false);
          setIsLoading(false);
        }}
        onSeeking={() => playlistPromptSession.interrupt()}
        onSeeked={() => playlistPromptSession.interrupt()}
        onTimeUpdate={(event) => {
          const audio = event.currentTarget;
          setCurrentTime(audio.currentTime);

          if (!Number.isFinite(audio.duration) || audio.duration <= 0) {
            return;
          }

          audioAnalyticsSession
            .progress(currentTrackKey, audio.currentTime, audio.duration)
            .forEach(trackAudioEvent);
          if (playlistPromptSession.progress(currentTrackKey, audio.currentTime, audio.duration, !audio.paused && !audio.seeking)
            && currentTrack?.analytics?.release_slug === onlyUCampaign.slug) {
            const storageKey = "broey-only-u-playlist-prompt";
            let alreadyShown = false;
            try {
              alreadyShown = window.sessionStorage.getItem(storageKey) === "shown";
              window.sessionStorage.setItem(storageKey, "shown");
            } catch { /* In-memory deduplication still works without storage. */ }
            if (!alreadyShown) {
              setPlaylistPromptTrack(currentTrackKey);
              trackEvent("playlist_prompt_view", { ...currentTrack.analytics, source_surface: "playlist_prompt" });
            }
          }
        }}
        onEnded={(event) => {
          if (currentTrack?.wrappedPlaybackSurface && playedWholeWrappedTrack(event.currentTarget)) {
            trackWrappedEvent("wrapped_track_complete", currentTrack.wrappedPlaybackSurface, { track_slug: "through-open-skies" });
          }
          setIsPlaying(false);
          setIsLoading(false);
          audioAnalyticsSession
            .complete(currentTrackKey)
            .forEach(trackAudioEvent);

          if (canGoNext) {
            setActiveQueueIndex(activeIndex + 1, true, "automatic");
            return;
          }

          continuePlaybackRef.current = false;
          setHasEnded(true);
        }}
        onError={() => {
          continuePlaybackRef.current = false;
          setIsPlaying(false);
          setIsLoading(false);
          setHasError(true);
        }}
      />
      <GlobalAudioPlayer />
      {playlistPromptTrack && playlistPromptTrack === currentTrackKey ? (
        <OnlyUPlaylistPrompt onDismiss={dismissPlaylistPrompt} />
      ) : null}
    </AudioPlayerContext.Provider>
  );
}
