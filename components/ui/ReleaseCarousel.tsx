"use client";

import {
  Children,
  cloneElement,
  isValidElement,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import type { PointerEvent, ReactElement, ReactNode } from "react";

type ReleaseCarouselProps = {
  labelledBy: string;
  children: ReactNode;
  initialIndex: number;
  initialArtworkAvailable: boolean;
  releaseCount: number;
  initialTitle: string;
  releaseTitles: string[];
  autoAdvance?: boolean;
};

type CarouselChildProps = {
  index: number;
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

function CarouselChildren({
  children,
  injectedProps,
  stagedArtwork,
}: {
  children: ReactNode;
  injectedProps: Omit<CarouselChildProps, "index">;
  stagedArtwork: ReadonlySet<number>;
}) {
  return Children.map(children, (child) => {
    if (!isValidElement<CarouselChildProps>(child)) {
      return child;
    }

    return cloneElement(child as ReactElement<CarouselChildProps>, {
      ...injectedProps,
      artworkRequested: stagedArtwork.has(child.props.index),
    });
  });
}

export type CarouselMetrics = {
  activeWidth: number;
  sideWidth: number;
  sideOffset: number;
  farOffset: number;
  sideScale: number;
  farScale: number;
  rem: number;
  dragDistance: number;
};

export type CarouselPointer = {
  x: number;
  y: number;
};

type DragState = {
  pointerId: number;
  startX: number;
  startY: number;
  startPosition: number;
  startScrollLeft: number;
  lastPosition: number;
  lastTime: number;
  velocity: number;
  intent: "pending" | "horizontal" | "vertical";
};

type MotionDirection = -1 | 0 | 1;

const dragIntentThreshold = 7;
const maxReleaseVelocity = 0.042;
const springStrength = 0.00015;
const springDamping = 0.0215;
const snapVelocity = 0.00065;
const momentumProjectionMs = 280;
const maxMomentumCards = 8;
const autoplayDelay = 4800;
const autoplayIdleDelay = 3600;
const autoplayReleaseVelocity = 0.0036;
const nativeScrollMediaQuery = "(max-width: 768px)";
const desktopArtworkRadius = 2;

const defaultMetrics: CarouselMetrics = {
  activeWidth: 520,
  sideWidth: 420,
  sideOffset: 420,
  farOffset: 760,
  sideScale: 0.64,
  farScale: 0.48,
  rem: 16,
  dragDistance: 300,
};

const wrapIndex = (index: number, count: number) => ((index % count) + count) % count;

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

const wrappedOffset = (index: number, position: number, count: number) => {
  if (count <= 0) {
    return 0;
  }

  const half = count / 2;
  return ((((index - position + half) % count) + count) % count) - half;
};

const shapeHandoffPosition = (position: number, direction: MotionDirection) => {
  const base = Math.floor(position);
  const fraction = position - base;
  const midpointBias = direction * Math.sin(fraction * Math.PI) * 0.105;
  const shapedFraction = clamp(
    fraction - Math.sin(fraction * Math.PI * 2) * 0.085 + midpointBias,
    0,
    1,
  );

  return base + shapedFraction;
};

export function ReleaseCarousel({
  labelledBy,
  children,
  initialIndex,
  initialArtworkAvailable,
  releaseCount,
  initialTitle,
  releaseTitles,
  autoAdvance = true,
}: ReleaseCarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const activePositionRef = useRef(initialIndex);
  const animationFrame = useRef<number | null>(null);
  const autoplayTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragState = useRef<DragState | null>(null);
  const prefersReducedMotion = useRef(false);
  const suppressNextSelect = useRef(false);
  const suppressSelectTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const releaseCountRef = useRef(Math.max(releaseCount, 1));
  const metricsRef = useRef(defaultMetrics);
  const settledArtworkFrame = useRef<number | null>(null);
  const [initialArtworkSettled, setInitialArtworkSettled] = useState(!initialArtworkAvailable);
  const [stagedArtwork, setStagedArtwork] = useState(() => new Set([initialIndex]));
  const [activePosition, setActivePosition] = useState(initialIndex);
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const [isDragging, setIsDragging] = useState(false);
  const [isGliding, setIsGliding] = useState(false);
  const [isPointerInside, setIsPointerInside] = useState(false);
  const [isFocusWithin, setIsFocusWithin] = useState(false);
  const [isUserActive, setIsUserActive] = useState(false);
  const [usesNativeScroll, setUsesNativeScroll] = useState(false);
  const [motionDirection, setMotionDirection] = useState<MotionDirection>(0);
  const [metrics, setMetrics] = useState<CarouselMetrics>(defaultMetrics);
  const [motionEnergy, setMotionEnergy] = useState(0);
  const [pointer, setPointer] = useState<CarouselPointer>({ x: 0.5, y: 0.42 });

  const stageArtwork = useCallback((indices: readonly number[]) => {
    setStagedArtwork((previous) => {
      if (indices.every((index) => previous.has(index))) {
        return previous;
      }

      return new Set([...previous, ...indices]);
    });
  }, []);

  const stageArtworkAround = useCallback((position: number, radius: number, native: boolean) => {
    const center = Math.round(position);
    const count = releaseCountRef.current;
    const nearby = Array.from({ length: radius * 2 + 1 }, (_, offset) => center + offset - radius);

    stageArtwork(native
      ? nearby.filter((index) => index >= 0 && index < count)
      : nearby.map((index) => wrapIndex(index, count)));
  }, [stageArtwork]);

  const onInitialArtworkSettled = useCallback(() => {
    if (settledArtworkFrame.current !== null) {
      return;
    }

    // Give the decoded lead a paint before neighboring covers enter the request queue.
    settledArtworkFrame.current = requestAnimationFrame(() => {
      settledArtworkFrame.current = requestAnimationFrame(() => {
        settledArtworkFrame.current = null;
        setInitialArtworkSettled(true);
      });
    });
  }, []);

  const commitPosition = useCallback((position: number, velocity = 0, syncActive = false) => {
    const count = releaseCountRef.current;

    activePositionRef.current = position;
    setActivePosition(position);

    if (syncActive) {
      setActiveIndex(wrapIndex(Math.round(position), count));
    }

    setMotionEnergy(clamp(Math.abs(velocity) * 42, 0, 1));
  }, []);

  const stopAnimation = useCallback(() => {
    if (animationFrame.current !== null) {
      cancelAnimationFrame(animationFrame.current);
      animationFrame.current = null;
    }

    setIsGliding(false);
  }, []);

  const clearAutoplayTimer = useCallback(() => {
    if (autoplayTimer.current) {
      clearTimeout(autoplayTimer.current);
      autoplayTimer.current = null;
    }
  }, []);

  const markUserActive = useCallback(() => {
    setIsUserActive(true);
    clearAutoplayTimer();

    if (idleTimer.current) {
      clearTimeout(idleTimer.current);
    }

    idleTimer.current = setTimeout(() => {
      setIsUserActive(false);
      idleTimer.current = null;
    }, autoplayIdleDelay);
  }, [clearAutoplayTimer]);

  const animateToPosition = useCallback(
    (targetPosition: number, releaseVelocity = 0) => {
      stageArtworkAround(targetPosition, desktopArtworkRadius, false);
      stopAnimation();
      setIsGliding(true);
      setMotionDirection(
        targetPosition === activePositionRef.current
          ? 0
          : targetPosition > activePositionRef.current
            ? 1
            : -1,
      );

      let lastTime = performance.now();
      let velocity = clamp(releaseVelocity, -maxReleaseVelocity, maxReleaseVelocity);

      const tick = (now: number) => {
        const deltaTime = clamp(now - lastTime, 1, 32);
        lastTime = now;

        const currentPosition = activePositionRef.current;
        const distance = targetPosition - currentPosition;

        velocity += distance * springStrength * deltaTime;
        velocity *= Math.exp(-springDamping * deltaTime);

        const nextPosition = currentPosition + velocity * deltaTime;
        commitPosition(nextPosition, velocity);

        if (Math.abs(distance) < 0.0022 && Math.abs(velocity) < 0.000215) {
          commitPosition(targetPosition, 0, true);
          setMotionDirection(0);
          setIsGliding(false);
          animationFrame.current = null;
          return;
        }

        animationFrame.current = requestAnimationFrame(tick);
      };

      animationFrame.current = requestAnimationFrame(tick);
    },
    [commitPosition, stageArtworkAround, stopAnimation],
  );

  const startMomentum = useCallback(
    (releaseVelocity: number) => {
      const currentPosition = activePositionRef.current;
      const projectedTravel =
        Math.abs(releaseVelocity) < snapVelocity
          ? 0
          : clamp(
              releaseVelocity * momentumProjectionMs,
              -maxMomentumCards,
              maxMomentumCards,
            );
      const snapTarget = Math.round(currentPosition + projectedTravel);

      animateToPosition(snapTarget, releaseVelocity * 0.68);
    },
    [animateToPosition],
  );

  const updateNativeActiveCard = useCallback(() => {
    const track = trackRef.current;

    if (!track) {
      return;
    }

    const cards = Array.from(track.querySelectorAll<HTMLElement>("[data-carousel-card]"));

    if (!cards.length) {
      return;
    }

    const trackCenter = track.scrollLeft + track.clientWidth / 2;
    let closestIndex = 0;
    let closestDistance = Number.POSITIVE_INFINITY;

    cards.forEach((card, index) => {
      const cardCenter = card.offsetLeft + card.offsetWidth / 2;
      const distance = Math.abs(trackCenter - cardCenter);

      if (distance < closestDistance) {
        closestDistance = distance;
        closestIndex = index;
      }
    });

    if (closestIndex !== initialIndex) {
      stageArtworkAround(closestIndex, 1, true);
    }
    commitPosition(closestIndex, 0, true);
    setMotionDirection(0);
    setMotionEnergy(0);
  }, [commitPosition, initialIndex, stageArtworkAround]);

  const scrollToNativeCard = useCallback(
    (index: number, behavior: ScrollBehavior = "smooth") => {
      const track = trackRef.current;

      if (!track) {
        return;
      }

      const cards = Array.from(track.querySelectorAll<HTMLElement>("[data-carousel-card]"));
      const nextIndex = clamp(index, 0, cards.length - 1);
      if (nextIndex !== initialIndex) {
        stageArtworkAround(nextIndex, 1, true);
      }

      cards[nextIndex]?.scrollIntoView({
        behavior,
        block: "nearest",
        inline: "center",
      });

      commitPosition(nextIndex, 0, true);
    },
    [commitPosition, initialIndex, stageArtworkAround],
  );

  const move = useCallback(
    (direction: "previous" | "next") => {
      if (usesNativeScroll) {
        scrollToNativeCard(activeIndex + (direction === "next" ? 1 : -1));
        return;
      }

      const targetPosition =
        Math.round(activePositionRef.current) + (direction === "next" ? 1 : -1);

      animateToPosition(targetPosition);
    },
    [activeIndex, animateToPosition, scrollToNativeCard, usesNativeScroll],
  );

  const selectIndex = useCallback(
    (index: number) => {
      if (suppressNextSelect.current) {
        suppressNextSelect.current = false;
        return;
      }

      if (usesNativeScroll) {
        scrollToNativeCard(index);
        return;
      }

      const targetPosition =
        activePositionRef.current +
        wrappedOffset(index, activePositionRef.current, releaseCountRef.current);

      animateToPosition(targetPosition);
    },
    [animateToPosition, scrollToNativeCard, usesNativeScroll],
  );

  const suppressCardClick = useCallback(() => {
    if (!suppressNextSelect.current) {
      return false;
    }

    suppressNextSelect.current = false;
    return true;
  }, []);

  const suppressSelectionBriefly = () => {
    suppressNextSelect.current = true;

    if (suppressSelectTimeout.current) {
      clearTimeout(suppressSelectTimeout.current);
    }

    suppressSelectTimeout.current = setTimeout(() => {
      suppressNextSelect.current = false;
    }, 250);
  };

  const updatePointer = (event: PointerEvent<HTMLDivElement>) => {
    const track = trackRef.current;

    if (!track) {
      return;
    }

    const bounds = track.getBoundingClientRect();

    setPointer({
      x: clamp((event.clientX - bounds.left) / bounds.width, 0, 1),
      y: clamp((event.clientY - bounds.top) / bounds.height, 0, 1),
    });
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    // Narrow layouts keep browser-native touch swiping; only mouse drags need help.
    if (usesNativeScroll && (event.pointerType !== "mouse" || event.button !== 0)) {
      return;
    }

    const target = event.target as HTMLElement;
    markUserActive();

    if (target.closest("a, button")) {
      return;
    }

    stopAnimation();
    setMotionDirection(0);
    updatePointer(event);

    dragState.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startPosition: activePositionRef.current,
      startScrollLeft: event.currentTarget.scrollLeft,
      lastPosition: activePositionRef.current,
      lastTime: performance.now(),
      velocity: 0,
      intent: "pending",
    };
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (usesNativeScroll && event.pointerType !== "mouse") {
      return;
    }

    updatePointer(event);

    const drag = dragState.current;

    if (!drag || drag.pointerId !== event.pointerId) {
      setMotionDirection(0);
      return;
    }

    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;

    if (drag.intent === "pending") {
      if (
        Math.abs(deltaY) > dragIntentThreshold &&
        Math.abs(deltaY) > Math.abs(deltaX) * 1.15
      ) {
        drag.intent = "vertical";
        return;
      }

      if (
        Math.abs(deltaX) < dragIntentThreshold ||
        Math.abs(deltaX) <= Math.abs(deltaY)
      ) {
        return;
      }

      drag.intent = "horizontal";
      setIsDragging(true);
      if (usesNativeScroll) {
        // Snap only after release so it does not fight each mouse movement.
        event.currentTarget.style.scrollSnapType = "none";
      }
      trackRef.current?.setPointerCapture(event.pointerId);
    }

    if (drag.intent !== "horizontal") {
      return;
    }

    event.preventDefault();

    if (usesNativeScroll) {
      event.currentTarget.scrollLeft = drag.startScrollLeft - deltaX;
      return;
    }

    const nextPosition =
      drag.startPosition - deltaX / Math.max(metricsRef.current.dragDistance, 1);
    const now = performance.now();
    const deltaTime = Math.max(now - drag.lastTime, 1);
    const instantVelocity = (nextPosition - drag.lastPosition) / deltaTime;
    const dragDirection = Math.sign(nextPosition - drag.lastPosition) as MotionDirection;

    drag.velocity = drag.velocity * 0.58 + instantVelocity * 0.42;
    drag.lastPosition = nextPosition;
    drag.lastTime = now;

    if (dragDirection !== 0) {
      setMotionDirection(dragDirection);
    }

    commitPosition(nextPosition, drag.velocity);
  };

  const handlePointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragState.current;
    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }
    dragState.current = null;

    if (trackRef.current?.hasPointerCapture(event.pointerId)) {
      trackRef.current.releasePointerCapture(event.pointerId);
    }

    if (drag.intent === "horizontal") {
      event.preventDefault();
      suppressSelectionBriefly();
      setIsDragging(false);
      if (usesNativeScroll) {
        updateNativeActiveCard();
        event.currentTarget.style.removeProperty("scroll-snap-type");
        scrollToNativeCard(activePositionRef.current);
        return;
      }
      startMomentum(drag.velocity);
      return;
    }

    setIsDragging(false);
    setMotionDirection(0);
  };

  useEffect(() => {
    releaseCountRef.current = Math.max(releaseCount, 1);
  }, [releaseCount]);

  useEffect(() => {
    const mediaQuery = window.matchMedia(nativeScrollMediaQuery);
    const updateNativeScrollMode = () => {
      setUsesNativeScroll(mediaQuery.matches);
    };

    updateNativeScrollMode();
    mediaQuery.addEventListener("change", updateNativeScrollMode);

    return () => {
      mediaQuery.removeEventListener("change", updateNativeScrollMode);
    };
  }, []);

  useEffect(() => {
    if (!usesNativeScroll) {
      return;
    }

    const frame = requestAnimationFrame(() => {
      stopAnimation();
      setIsDragging(false);
      scrollToNativeCard(wrapIndex(Math.round(activePositionRef.current), releaseCountRef.current), "auto");
      updateNativeActiveCard();
    });

    return () => cancelAnimationFrame(frame);
  }, [scrollToNativeCard, stopAnimation, updateNativeActiveCard, usesNativeScroll]);

  useEffect(() => {
    const track = trackRef.current;

    if (!track) {
      return undefined;
    }

    const readLength = (propertyName: string, fallback: number) => {
      const probe = document.createElement("div");

      probe.style.position = "absolute";
      probe.style.visibility = "hidden";
      probe.style.pointerEvents = "none";
      probe.style.width = `var(${propertyName})`;
      probe.style.height = "0";

      track.appendChild(probe);
      const width = probe.getBoundingClientRect().width;
      probe.remove();

      return Number.isFinite(width) && width > 0 ? width : fallback;
    };

    const measureCarousel = () => {
      const computed = getComputedStyle(track);
      const rootComputed = getComputedStyle(document.documentElement);
      const rem = parseFloat(rootComputed.fontSize) || defaultMetrics.rem;
      const activeWidth = readLength(
        "--music-carousel-active-card-width",
        defaultMetrics.activeWidth,
      );
      const sideWidth = readLength("--music-carousel-side-card-width", defaultMetrics.sideWidth);
      const sideOffset = readLength("--music-carousel-side-offset", defaultMetrics.sideOffset);
      const farOffset = readLength("--music-carousel-far-offset", defaultMetrics.farOffset);
      const sideScale =
        parseFloat(computed.getPropertyValue("--music-carousel-side-scale")) ||
        defaultMetrics.sideScale;
      const farScale =
        parseFloat(computed.getPropertyValue("--music-carousel-far-scale")) ||
        defaultMetrics.farScale;
      const dragDistance = clamp(track.clientWidth * 0.28, 130, 340);
      const nextMetrics = {
        activeWidth,
        sideWidth,
        sideOffset,
        farOffset,
        sideScale,
        farScale,
        rem,
        dragDistance,
      };

      metricsRef.current = nextMetrics;
      setMetrics(nextMetrics);
    };

    measureCarousel();

    const resizeObserver = new ResizeObserver(measureCarousel);
    resizeObserver.observe(track);
    window.addEventListener("resize", measureCarousel);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", measureCarousel);
    };
  }, []);

  const artworkCenter = Math.round(activePosition);
  const desktopArtworkInUse = !usesNativeScroll && (initialArtworkSettled || isDragging || isGliding);

  useEffect(() => {
    if (desktopArtworkInUse) {
      stageArtworkAround(artworkCenter, desktopArtworkRadius, false);
    }
  }, [artworkCenter, desktopArtworkInUse, stageArtworkAround]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || !usesNativeScroll || !initialArtworkSettled) {
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      const nearby = entries.filter((entry) => entry.isIntersecting);
      for (const { target } of nearby) {
        observer.unobserve(target);
      }
      stageArtwork(nearby.map(({ target }) => Number(target.getAttribute("data-carousel-index"))));
    }, { root: track, rootMargin: "0px 55% 0px 55%" });

    track.querySelectorAll("[data-carousel-card]").forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, [initialArtworkSettled, stageArtwork, usesNativeScroll]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      commitPosition(initialIndex, 0, true);
    });

    return () => cancelAnimationFrame(frame);
  }, [commitPosition, initialIndex]);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateReducedMotion = () => {
      prefersReducedMotion.current = mediaQuery.matches;
    };

    updateReducedMotion();
    mediaQuery.addEventListener("change", updateReducedMotion);

    return () => {
      mediaQuery.removeEventListener("change", updateReducedMotion);
    };
  }, []);

  useEffect(() => {
    clearAutoplayTimer();

    if (
      !autoAdvance ||
      prefersReducedMotion.current ||
      usesNativeScroll ||
      isDragging ||
      isGliding ||
      isPointerInside ||
      isFocusWithin ||
      isUserActive ||
      releaseCount <= 1
    ) {
      return undefined;
    }

    autoplayTimer.current = setTimeout(() => {
      if (document.visibilityState !== "visible" || prefersReducedMotion.current) {
        return;
      }

      animateToPosition(Math.round(activePositionRef.current) + 1, autoplayReleaseVelocity);
    }, autoplayDelay);

    return clearAutoplayTimer;
  }, [
    activeIndex,
    autoAdvance,
    animateToPosition,
    clearAutoplayTimer,
    isDragging,
    isFocusWithin,
    isGliding,
    isPointerInside,
    isUserActive,
    releaseCount,
    usesNativeScroll,
  ]);

  useEffect(
    () => () => {
      stopAnimation();
      clearAutoplayTimer();

      if (settledArtworkFrame.current !== null) {
        cancelAnimationFrame(settledArtworkFrame.current);
        settledArtworkFrame.current = null;
      }

      if (idleTimer.current) {
        clearTimeout(idleTimer.current);
      }

      if (suppressSelectTimeout.current) {
        clearTimeout(suppressSelectTimeout.current);
      }
    },
    [clearAutoplayTimer, stopAnimation],
  );

  const activeTitle = releaseTitles[activeIndex] ?? initialTitle;
  const isInteracting = isDragging || isGliding;
  const isPaused = isPointerInside || isFocusWithin || isUserActive;
  const displayPosition = shapeHandoffPosition(activePosition, motionDirection);
  return (
    <div className="music-release-carousel-shell">
      <p className="sr-only" aria-live="polite">
        {activeTitle}
      </p>
      <div
        ref={trackRef}
        role="region"
        aria-labelledby={labelledBy}
        tabIndex={0}
        data-dragging={isDragging ? "true" : "false"}
        data-motion={isInteracting ? "live" : "settled"}
        data-native-scroll={usesNativeScroll ? "true" : "false"}
        data-user-active={isPaused ? "true" : "false"}
        className="music-release-carousel-stage focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-cyan)]"
        onKeyDown={(event) => {
          markUserActive();

          if (event.key === "ArrowRight") {
            event.preventDefault();
            move("next");
          }

          if (event.key === "ArrowLeft") {
            event.preventDefault();
            move("previous");
          }
        }}
        onScroll={usesNativeScroll ? updateNativeActiveCard : undefined}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onLostPointerCapture={handlePointerEnd}
        onClickCapture={(event) => {
          if (usesNativeScroll && suppressCardClick()) {
            event.preventDefault();
            event.stopPropagation();
          }
        }}
        onPointerEnter={
          usesNativeScroll
            ? undefined
            : () => {
                setIsPointerInside(true);
                markUserActive();
              }
        }
        onPointerLeave={
          usesNativeScroll
            ? undefined
            : () => {
                setIsPointerInside(false);
                if (!dragState.current) {
                  setPointer({ x: 0.5, y: 0.42 });
                }
              }
        }
        onFocusCapture={() => {
          setIsFocusWithin(true);
          markUserActive();
        }}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
            setIsFocusWithin(false);
            markUserActive();
          }
        }}
      >
        <div className="music-carousel-spin-cue" aria-hidden="true">
          <span className="music-carousel-spin-cue-chevron music-carousel-spin-cue-chevron-left" />
          <span className="music-carousel-spin-cue-track">
            <span className="music-carousel-spin-cue-grip" />
          </span>
          <span className="music-carousel-spin-cue-chevron music-carousel-spin-cue-chevron-right" />
        </div>
        <CarouselChildren
          stagedArtwork={stagedArtwork}
          injectedProps={{
            onInitialArtworkSettled,
            activeIndex,
            activePosition,
            displayPosition,
            releaseCount,
            metrics,
            motionEnergy,
            pointer,
            onSelect: selectIndex,
            suppressCardClick,
          }}
        >
          {children}
        </CarouselChildren>
      </div>
      <div className="music-carousel-mobile-controls">
        <button
          type="button"
          className="music-carousel-control music-carousel-narrow-arrow"
          aria-label="Previous highlighted release"
          disabled={activeIndex === 0}
          onClick={() => {
            markUserActive();
            move("previous");
          }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="m14 6-6 6 6 6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <div className="music-carousel-mobile-status" aria-hidden="true">
          <div className="music-carousel-spin-cue music-carousel-spin-cue-mobile">
            <span className="music-carousel-spin-cue-track">
              <span className="music-carousel-spin-cue-grip" />
            </span>
          </div>
        </div>
        <button
          type="button"
          className="music-carousel-control music-carousel-narrow-arrow"
          aria-label="Next highlighted release"
          disabled={activeIndex >= releaseCount - 1}
          onClick={() => {
            markUserActive();
            move("next");
          }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="m10 6 6 6-6 6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
    </div>
  );
}
