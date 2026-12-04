import { trackEvent, type AnalyticsEventMap, type WrappedSurface } from "./analytics.ts";

type WrappedEvent = Extract<keyof AnalyticsEventMap, `wrapped_${string}`>;
type EventDetails<Name extends WrappedEvent> = Omit<AnalyticsEventMap[Name],
  "campaign" | "source_surface" | "page_path" | "utm_campaign" | "utm_source" | "utm_medium" | "utm_content" | "utm_term">;

const campaign = "wrapped_2026";
const surfaces = {
  home: "/",
  wrapped: "/wrapped/2026",
  wrapped_finale: "/wrapped/2026",
  wrapped_journal: "/journal/2026-in-retrospect",
} as const;
const keyPrefix = "broey-wrapped-2026:";
const recorded = new Set<string>();
let attribution: "newsletter" | "instagram" | undefined;

function readSession(key: string) {
  try { return window.sessionStorage.getItem(keyPrefix + key); }
  catch { return null; }
}

function writeSession(key: string, value: string) {
  try { window.sessionStorage.setItem(keyPrefix + key, value); }
  catch { /* Tracking still works without session storage. */ }
}

function optedOut() {
  try { return Boolean(window.localStorage.getItem("umami.disabled")); }
  catch { return false; }
}

function campaignProperties() {
  const existing = attribution ?? readSession("source");
  const params = new URLSearchParams(window.location.search);
  const source = params.get("utm_source");
  const medium = params.get("utm_medium");
  if (!existing && params.get("utm_campaign") === campaign &&
      ((source === "newsletter" && medium === "email") ||
       (source === "instagram" && medium === "social"))) {
    attribution = source;
    writeSession("source", source);
  }

  const channel = attribution ?? existing;
  if (channel === "newsletter") return { utm_campaign: campaign, utm_source: channel, utm_medium: "email" };
  if (channel === "instagram") return { utm_campaign: campaign, utm_source: channel, utm_medium: "social" };
  return {};
}

export function trackWrappedEvent<Name extends WrappedEvent>(
  name: Name,
  surface: WrappedSurface,
  details: EventDetails<Name>,
  distinct = "",
) {
  if (optedOut()) return;
  const key = [name, distinct].filter(Boolean).join(":");
  if (recorded.has(key) || readSession(key)) return;

  if (typeof window.umami?.track !== "function" &&
      !(window.location.hostname === "broey.net" && process.env.NEXT_PUBLIC_UMAMI_SCRIPT_URL &&
        process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID)) return;

  const properties = {
    campaign,
    source_surface: surface,
    page_path: surfaces[surface],
    ...campaignProperties(),
    ...details,
  } as AnalyticsEventMap[Name];

  recorded.add(key);
  const send = (remaining: number) => {
    if (!optedOut() && typeof window.umami?.track === "function") {
      writeSession(key, "1");
      trackEvent(name, properties);
    } else if (remaining > 0 && !optedOut()) {
      // An initial deep link can hydrate before the existing async tracker is ready.
      window.setTimeout(() => send(remaining - 1), 100);
    } else {
      recorded.delete(key);
    }
  };
  send(50);
}

export class WrappedProgress {
  private nextChapter: number | undefined;

  visit(index: number, previous: number, lastChapter: number) {
    if (index === 0) this.nextChapter = undefined;
    const started = previous === 0 && index === 1;
    if (started) this.nextChapter = 1;
    if (index !== this.nextChapter) return { started, completed: false };

    const completed = index === lastChapter;
    this.nextChapter = completed ? undefined : index + 1;
    return { started, completed };
  }
}

export function playedWholeWrappedTrack({ ended, duration, played }: Pick<HTMLMediaElement, "ended" | "duration" | "played">) {
  // Browser-reported played ranges exclude seeks. Allow a small encoder/timing
  // tolerance at the edges while requiring one contiguous range.
  return ended && Number.isFinite(duration) && duration > 1 && played.length === 1 &&
    played.start(0) <= 0.25 && played.end(0) >= duration - 0.25;
}
