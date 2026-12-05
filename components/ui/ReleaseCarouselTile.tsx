"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useAudioPlayer, type GlobalAudioQueue } from "@/components/audio/useAudioPlayer";
import { PendingArtwork } from "@/components/ui/PendingArtwork";
import { releaseDetailHref } from "@/content/release-actions";
import type { ReleaseEntry, ReleaseType } from "@/content/releases";
import type { CSSProperties, ReactNode } from "react";
import type { CarouselMetrics, CarouselPointer } from "@/components/ui/ReleaseCarousel";
import { trackEvent } from "@/lib/analytics";
import { trackOnlyUPresave, useOnlyUReleased } from "@/components/sections/OnlyUCountdown";
import { campaignUrl, onlyUCampaign } from "@/content/only-u-campaign";

export type CarouselRelease = Pick<
  ReleaseEntry,
  | "title"
  | "artistName"
  | "slug"
  | "type"
  | "year"
  | "releaseDate"
  | "availableAt"
  | "coverImage"
  | "coverAlt"
  | "artworkPresentation"
  | "featured"
> & {
  releaseTypeDisplay?: string;
  releasedAtRender?: boolean;
  tileKind: "collection" | "single";
};

type ReleaseCarouselTileProps = {
  release: CarouselRelease;
  index: number;
  audioQueue?: GlobalAudioQueue;
  initialArtwork: boolean;
  artworkRequested?: boolean;
  onInitialArtworkSettled?: () => void;
  activeIndex?: number;
  activePosition?: number;
  displayPosition?: number;
  releaseCount?: number;
  metrics?: CarouselMetrics;
  motionEnergy?: number;
  pointer?: CarouselPointer;
  onSelect?: (index: number) => void;
  suppressCardClick?: () => boolean;
};

type CarouselTileStyle = CSSProperties & Record<`--${string}`, string | number>;

type VisualState = {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotateX: number;
  rotateY: number;
  opacity: number;
  saturation: number;
  brightness: number;
  contrast: number;
  width: number;
  zIndex: number;
  glowX: number;
  glowY: number;
  glowOpacity: number;
  focusWeight: number;
};

const releaseTypeLabel: Record<ReleaseType, string> = {
  single: "Single",
  ep: "EP",
  remix: "Remix",
  mix: "Mix",
  set: "Set",
};

const releaseDateLabel = (release: CarouselRelease) => {
  if (release.year) return String(release.year);
  if (release.releaseDate) return release.releaseDate.slice(0, 4);

  return undefined;
};

const fallbackMetrics: CarouselMetrics = {
  activeWidth: 520,
  sideWidth: 420,
  sideOffset: 420,
  farOffset: 760,
  sideScale: 0.64,
  farScale: 0.48,
  rem: 16,
  dragDistance: 300,
};

const fallbackPointer: CarouselPointer = { x: 0.5, y: 0.42 };

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

const lerp = (from: number, to: number, progress: number) =>
  from + (to - from) * progress;

const smoothstep = (progress: number) => progress * progress * (3 - 2 * progress);

const softstep = (progress: number) => lerp(progress, smoothstep(progress), 0.5);

const rgba = (red: number, green: number, blue: number, alpha: number) =>
  `rgba(${red}, ${green}, ${blue}, ${alpha.toFixed(3)})`;

const circularOffset = (index: number, activePosition: number, releaseCount: number) => {
  const rawOffset = index - activePosition;
  const half = releaseCount / 2;

  return ((((rawOffset + half) % releaseCount) + releaseCount) % releaseCount) - half;
};

const distanceBucket = (distance: number) => {
  if (distance < 0.5) return 0;
  if (distance < 1.5) return 1;
  if (distance < 2.5) return 2;

  return 3;
};

const visualStateForOffset = (
  offset: number,
  metrics: CarouselMetrics,
  pointer: CarouselPointer,
  motionEnergy: number,
): VisualState => {
  const sign = offset < 0 ? -1 : offset > 0 ? 1 : 0;
  const distance = Math.abs(offset);
  const nearProgress = softstep(clamp(distance, 0, 1));
  const farProgress = softstep(clamp(distance - 1, 0, 1));
  const offstageProgress = softstep(clamp(distance - 2, 0, 1));
  const focusWeight = 1 - softstep(clamp(distance, 0, 1));
  const hoverWeight = clamp(1 - distance * 0.88, 0, 1);
  const sideScale = metrics.sideScale || fallbackMetrics.sideScale;
  const farScale = metrics.farScale || fallbackMetrics.farScale;
  const xAbs =
    distance <= 1
      ? metrics.sideOffset * nearProgress
      : metrics.sideOffset +
        (metrics.farOffset - metrics.sideOffset) * farProgress +
        metrics.sideOffset * 0.42 * offstageProgress;
  const z =
    distance <= 1
      ? -metrics.rem * 7 * nearProgress
      : -metrics.rem * 7 -
        metrics.rem * 7 * farProgress -
        metrics.rem * 6 * offstageProgress;
  const scale =
    distance <= 1
      ? lerp(1, sideScale, nearProgress)
      : lerp(sideScale, farScale, farProgress) * (1 - offstageProgress * 0.16);
  const opacity =
    distance <= 1
      ? lerp(1, 0.66, nearProgress)
      : distance <= 2
        ? lerp(0.66, 0.24, farProgress)
        : lerp(0.24, 0, offstageProgress);
  const pointerX = pointer.x - 0.5;
  const pointerY = pointer.y - 0.5;
  const rotateY =
    -sign * lerp(0, 15, smoothstep(clamp(distance / 2, 0, 1))) +
    pointerX * 10.5 * hoverWeight;
  const rotateX = -pointerY * 8.5 * hoverWeight;

  return {
    x: sign * xAbs,
    y: -motionEnergy * 12 * focusWeight - Math.abs(pointerX) * 5 * hoverWeight,
    z,
    scale,
    rotateX,
    rotateY,
    opacity,
    saturation:
      distance <= 1 ? lerp(1.12, 0.9, nearProgress) : lerp(0.9, 0.72, farProgress),
    brightness:
      distance <= 1 ? lerp(1.07, 0.78, nearProgress) : lerp(0.78, 0.58, farProgress),
    contrast: lerp(1.03, 1, clamp(distance, 0, 1)),
    width: lerp(metrics.activeWidth, metrics.sideWidth, nearProgress),
    zIndex: Math.max(1, 1000 - Math.round(distance * 100)),
    glowX: clamp(pointer.x * 100, 12, 88),
    glowY: clamp(pointer.y * 100, 10, 82),
    glowOpacity: clamp(0.08 + focusWeight * (0.62 + motionEnergy * 0.42), 0, 0.95),
    focusWeight,
  };
};

// Size for the centered slot so the same URL can travel with a card. These
// values mirror the artwork frame inside the mobile, desktop and short layouts.
const carouselArtworkSizes = [
  "(max-width: 768px) min(calc(84vw - 26px), 334px)",
  "(max-height: 560px) and (orientation: landscape) calc(min(54vw, 42svh, 256px) - 18px)",
  "(min-width: 1600px) calc(clamp(400px, 23vw, 600px) - 32px)",
  "calc(clamp(420px, 37svh, 560px) - clamp(26px, 1.9vw, 32px))",
].join(", ");

function CarouselArtwork({
  release,
  initialArtwork,
  artworkRequested,
  onInitialArtworkSettled,
  children,
}: {
  release: CarouselRelease;
  initialArtwork: boolean;
  artworkRequested: boolean;
  onInitialArtworkSettled?: () => void;
  children?: ReactNode;
}) {
  const alt = release.coverAlt ?? `${release.title} cover art`;
  const fallbackEyebrow = "Artwork pending";

  if (!release.coverImage) {
    return (
      <div className="music-release-artwork release-artwork-frame relative aspect-square overflow-hidden">
        <PendingArtwork
          alt={alt}
          eyebrow={fallbackEyebrow}
          label={release.title}
          className="h-full w-full"
        />
        {children}
      </div>
    );
  }

  return (
    <div className="music-release-artwork release-artwork-frame relative aspect-square overflow-hidden">
      {initialArtwork || artworkRequested ? (
        <Image
          src={release.coverImage}
          alt={alt}
          fill
          draggable={false}
          sizes={carouselArtworkSizes}
          loading={initialArtwork ? "eager" : "lazy"}
          fetchPriority={initialArtwork ? "high" : undefined}
          decoding={initialArtwork ? "sync" : undefined}
          onLoad={initialArtwork ? onInitialArtworkSettled : undefined}
          onError={initialArtwork ? onInitialArtworkSettled : undefined}
          className="pointer-events-none select-none"
          style={{
            objectFit: release.artworkPresentation?.fit ?? "cover",
            objectPosition: release.artworkPresentation?.position ?? "center",
          }}
        />
      ) : (
        <span className="sr-only" role="img" aria-label={alt} />
      )}
      <div className="music-release-artwork-shade" aria-hidden="true" />
      {children}
    </div>
  );
}

function CarouselPlayAction({
  isActive,
  queue,
  releaseTitle,
}: {
  isActive: boolean;
  queue: GlobalAudioQueue;
  releaseTitle: string;
}) {
  const { currentQueue, hasEnded, isPlaying, playQueue } = useAudioPlayer();
  const isCurrentQueueTrack =
    currentQueue?.queueId === queue.queueId && currentQueue.activeIndex === queue.activeIndex;
  const isQueuedReplayState = isCurrentQueueTrack && hasEnded;
  const state = isQueuedReplayState ? "replay" : "play";
  const label = state === "replay" ? "Replay" : "Play";

  return (
    <button
      type="button"
      tabIndex={isActive ? 0 : -1}
      className="music-release-play-action"
      data-state={state}
      data-current={isCurrentQueueTrack ? "true" : "false"}
      data-playing={isCurrentQueueTrack && isPlaying ? "true" : "false"}
      aria-label={`${label} ${releaseTitle} from ${queue.queueTitle}`}
      onClick={(event) => {
        event.stopPropagation();

        playQueue(queue, queue.activeIndex);
      }}
    >
      <span className="music-release-play-action-icon" aria-hidden="true">
        <span className="music-release-play-action-triangle-icon" />
      </span>
      <span>{label}</span>
    </button>
  );
}

export function ReleaseCarouselTile({
  release,
  index,
  audioQueue: contextualAudioQueue,
  initialArtwork,
  artworkRequested = false,
  onInitialArtworkSettled,
  activeIndex = 0,
  activePosition = activeIndex,
  displayPosition = activePosition,
  releaseCount = 1,
  metrics = fallbackMetrics,
  motionEnergy = 0,
  pointer = fallbackPointer,
  onSelect,
  suppressCardClick,
}: ReleaseCarouselTileProps) {
  const router = useRouter();
  const isCampaign = release.slug === onlyUCampaign.slug;
  const { released } = useOnlyUReleased(isCampaign, release.releasedAtRender);
  const isUpcoming = isCampaign && !released;
  const safeReleaseCount = Math.max(releaseCount, 1);
  const offset = circularOffset(index, displayPosition, safeReleaseCount);
  const distance = Math.abs(offset);
  const isActive = activeIndex === index;
  const releaseTypeDisplay = release.releaseTypeDisplay ?? releaseTypeLabel[release.type];
  const meta = [releaseTypeDisplay, releaseDateLabel(release)].filter(Boolean).join(" / ");
  const detailHref = isUpcoming
    ? campaignUrl(onlyUCampaign.presaveUrl, "home_tile")
    : releaseDetailHref(release);
  const audioQueue = isUpcoming ? undefined : contextualAudioQueue;
  const side = distance < 0.001 ? "center" : offset < 0 ? "left" : "right";
  const isCurrent = Boolean(release.featured);
  const currentReleaseBadge =
    isUpcoming ? "Out October 15" : release.title.length <= 12 ? `${release.title} out now` : "Out now";
  const visualState = visualStateForOffset(offset, metrics, pointer, motionEnergy);
  const accentColor = isCurrent ? [211, 169, 91] : [63, 177, 217];
  const focusWeight = visualState.focusWeight;
  const selectCard = () => {
    if (isActive) {
      if (isUpcoming) {
        trackOnlyUPresave("home");
        window.location.assign(detailHref);
        return;
      }
      trackEvent("release_open", {
        release_slug: release.slug,
        source_surface: "home",
      });
      router.push(detailHref);
      return;
    }

    onSelect?.(index);
  };

  const style: CarouselTileStyle = {
    "--carousel-x": `${visualState.x}px`,
    "--carousel-y": `${visualState.y}px`,
    "--carousel-z": `${visualState.z}px`,
    "--carousel-scale": visualState.scale.toFixed(4),
    "--carousel-rotate-x": `${visualState.rotateX.toFixed(3)}deg`,
    "--carousel-rotate-y": `${visualState.rotateY.toFixed(3)}deg`,
    "--carousel-opacity": visualState.opacity.toFixed(4),
    "--carousel-inactive-opacity": isActive ? "1" : "0.35",
    "--carousel-inactive-scale": isActive ? "1" : "0.88",
    "--carousel-saturation": visualState.saturation.toFixed(4),
    "--carousel-brightness": visualState.brightness.toFixed(4),
    "--carousel-contrast": visualState.contrast.toFixed(4),
    "--carousel-card-width": `${visualState.width}px`,
    "--carousel-glow-x": `${visualState.glowX}%`,
    "--carousel-glow-y": `${visualState.glowY}%`,
    "--carousel-glow-opacity": visualState.glowOpacity.toFixed(4),
    background: `
      linear-gradient(145deg, ${rgba(255, 255, 255, 0.045 + focusWeight * 0.095)}, ${rgba(255, 255, 255, 0.018 + focusWeight * 0.017)} 45%),
      rgba(10, 12, 16, ${(0.48 + focusWeight * 0.22).toFixed(3)})
    `,
    borderColor: rgba(
      accentColor[0],
      accentColor[1],
      accentColor[2],
      (0.12 + focusWeight * (isCurrent ? 0.58 : 0.38)),
    ),
    boxShadow: `
      0 ${(22 + focusWeight * 24).toFixed(2)}px ${(60 + focusWeight * 64).toFixed(2)}px ${rgba(0, 0, 0, 0.34 + focusWeight * 0.38)},
      0 0 0 1px ${rgba(accentColor[0], accentColor[1], accentColor[2], (isCurrent ? 0.1 : 0.04) + focusWeight * 0.24)},
      0 0 ${(18 + focusWeight * 58).toFixed(2)}px ${rgba(accentColor[0], accentColor[1], accentColor[2], 0.05 + focusWeight * 0.15)},
      inset 0 1px 0 ${rgba(255, 255, 255, 0.04 + focusWeight * 0.12)}
    `,
    zIndex: visualState.zIndex,
  };

  return (
    <article
      style={style}
      onClick={(event) => {
        if (suppressCardClick?.()) {
          return;
        }

        if ((event.target as HTMLElement).closest("a, button") && isActive) {
          return;
        }

        selectCard();
      }}
      onDragStart={(event) => event.preventDefault()}
      data-carousel-card
      data-carousel-index={index}
      data-active={isActive ? "true" : "false"}
      data-current={isCurrent ? "true" : "false"}
      data-tile-kind={release.tileKind}
      data-side={side}
      data-distance={distanceBucket(distance)}
      data-release-title={release.title}
      aria-current={isActive ? "true" : undefined}
      className="music-release-card group relative flex shrink-0 snap-center flex-col overflow-hidden rounded-lg border border-white/10 bg-white/[0.045]"
    >
      <div className="music-release-card-glow" aria-hidden="true" />
      <div className="music-release-card-body relative z-10 flex h-full flex-col gap-2.5 p-2.5 sm:p-3">
        <CarouselArtwork
          release={release}
          initialArtwork={initialArtwork}
          artworkRequested={artworkRequested}
          onInitialArtworkSettled={onInitialArtworkSettled}
        >
          {audioQueue ? (
            <CarouselPlayAction
              isActive={isActive}
              queue={audioQueue}
              releaseTitle={release.title}
            />
          ) : null}
        </CarouselArtwork>
        <div className="music-release-card-panel">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--color-muted)]">
              {meta}
            </p>
            <div className="music-release-badge-stack">
              {isCurrent || isUpcoming ? (
                <span className="music-release-status-badge">{currentReleaseBadge}</span>
              ) : null}
            </div>
          </div>
          <h2 className="site-heading break-words text-3xl font-semibold leading-[0.98] text-white sm:text-4xl">
            {release.title}
          </h2>
          {isCampaign ? <p className="text-sm text-[var(--color-muted)]">{release.artistName}</p> : null}
          <div className="music-release-action-row">
            <Link
              href={detailHref}
              prefetch={isActive ? undefined : false}
              aria-label={isUpcoming ? `Presave ${release.title}` : `View ${release.title} release page`}
              className="music-release-view-cta"
              tabIndex={isActive ? 0 : -1}
              onClick={(event) => {
                if (isActive) {
                  event.stopPropagation();
                  if (isUpcoming) {
                    trackOnlyUPresave("home");
                    return;
                  }
                  trackEvent("release_open", {
                    release_slug: release.slug,
                    source_surface: "home",
                  });
                  return;
                }

                event.preventDefault();
                onSelect?.(index);
              }}
            >
              {isUpcoming ? "Presave" : "Open"} {release.title} <span aria-hidden="true">&rarr;</span>
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
