import { onlyUCampaign } from "../content/only-u-campaign.ts";
import type { RecommendationAudioProperties, RecommendationContext, RecommendationInteraction } from "./recommendation-analytics.ts";

export type AnalyticsSourceSurface =
  | "home"
  | "release_banner"
  | "music_catalog"
  | "release_page"
  | "playlist_prompt"
  | "recommendations"
  | "project_tracklist"
  | "merch_page"
  | "press"
  | "about"
  | "contact_page"
  | "join"
  | "footer";

type CampaignAttributionProperties = {
  page_path: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
};

type NewsletterLifecycleProperties = CampaignAttributionProperties & {
  source_surface: AnalyticsSourceSurface;
};

type AudioEventProperties = Omit<RecommendationAudioProperties, "source_surface"> & {
  source_surface?: AnalyticsSourceSurface;
  release_slug?: string;
  track_slug?: string;
  track_title?: string;
  project_slug?: string;
  genre?: string;
};

export type WrappedSurface = "home" | "wrapped" | "wrapped_finale" | "wrapped_journal";

type WrappedProperties = CampaignAttributionProperties & {
  campaign: "wrapped_2026";
  source_surface: WrappedSurface;
};

export type AnalyticsEventMap = {
  wrapped_home_banner_click: WrappedProperties & { source_surface: "home" };
  wrapped_start: WrappedProperties;
  wrapped_chapter_view: WrappedProperties & { chapter_id: string; chapter_number: number };
  wrapped_complete: WrappedProperties & { chapter_count: number };
  wrapped_track_play: WrappedProperties & { track_slug: "through-open-skies" };
  wrapped_track_complete: WrappedProperties & { track_slug: "through-open-skies" };
  wrapped_journal_open: WrappedProperties;
  wrapped_music_open: WrappedProperties & { source_surface: "wrapped_finale"; destination_path: "/music" };
  wrapped_release_click: WrappedProperties & { release_slug: string; destination_type: "release_page" };
  personalization_change: { enabled: boolean; source_surface: "music_catalog" };
  recommendation_impression: RecommendationContext & {
    source_surface: "recommendations";
    interaction_type: "impression";
  };
  recommendation_interaction: RecommendationContext & {
    source_surface: "recommendations";
    interaction_type: Exclude<RecommendationInteraction, "impression" | "open">;
  };
  presave_click: CampaignAttributionProperties & {
    release_slug: string;
    source_surface: AnalyticsSourceSurface;
    destination_type: "presave";
  };
  audio_play: AudioEventProperties;
  audio_25_percent: AudioEventProperties;
  audio_50_percent: AudioEventProperties;
  audio_75_percent: AudioEventProperties;
  audio_complete: AudioEventProperties;
  playlist_prompt_view: AudioEventProperties & { source_surface: "playlist_prompt" };
  playlist_prompt_dismiss: AudioEventProperties & { source_surface: "playlist_prompt" };
  playlist_prompt_click: AudioEventProperties & {
    source_surface: "playlist_prompt";
    platform: string;
    destination_type: string;
  };
  streaming_click: {
    release_slug?: string;
    track_slug?: string;
    platform: string;
    destination_type: string;
    source_surface: AnalyticsSourceSurface;
  };
  genre_filter: {
    genre: string;
    result_count: number;
  };
  release_open: {
    release_slug: string;
    source_surface: AnalyticsSourceSurface;
    interaction_type?: "open";
  } & Partial<RecommendationContext>;
  newsletter_signup: {
    source_surface: AnalyticsSourceSurface;
    page_path: string;
  };
  join_page_view: NewsletterLifecycleProperties;
  newsletter_signup_submit: NewsletterLifecycleProperties;
  newsletter_signup_success: NewsletterLifecycleProperties;
  newsletter_signup_error: NewsletterLifecycleProperties & {
    error_type: string;
  };
  newsletter_signup_followup_click: NewsletterLifecycleProperties & {
    destination: string;
  };
  contact_submit: {
    source_surface: AnalyticsSourceSurface;
    page_path: string;
  };
  merch_click: {
    product_title: string;
    category: string;
    source_surface: AnalyticsSourceSurface;
  };
  press_click: {
    publication: string;
    source_surface: AnalyticsSourceSurface;
  };
};

export type AnalyticsEventName = keyof AnalyticsEventMap;

const campaignAttributionKey = "broey-campaign-attribution";
const utmKeys = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;

export function rememberCampaignAttribution() {
  try {
    const params = new URLSearchParams(window.location.search);
    const values = Object.fromEntries(utmKeys.map(key => [key, params.get(key)?.trim()])
      .filter(([, value]) => Boolean(value)));
    if (Object.keys(values).length) {
      window.sessionStorage.setItem(campaignAttributionKey, JSON.stringify(values));
    }
  } catch { /* Tracking remains optional when storage is unavailable. */ }
}

export function campaignAnalyticsProperties() {
  rememberCampaignAttribution();
  let stored: Record<string, string> = {};
  try {
    const value = JSON.parse(window.sessionStorage.getItem(campaignAttributionKey) ?? "{}");
    stored = Object.fromEntries(utmKeys.filter(key => typeof value?.[key] === "string")
      .map(key => [key, value[key]]));
  } catch { /* Do not let analytics affect navigation or playback. */ }
  return { page_path: window.location.pathname, campaign: onlyUCampaign.campaign, ...stored };
}

export function newsletterAnalyticsProperties(
  sourceSurface: AnalyticsSourceSurface,
): NewsletterLifecycleProperties {
  const searchParams = new URLSearchParams(window.location.search);
  const campaignProperties = Object.fromEntries(
    ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]
      .map((key) => [key, searchParams.get(key)?.trim()] as const)
      .filter((entry): entry is readonly [string, string] => Boolean(entry[1])),
  );

  return {
    source_surface: sourceSurface,
    page_path: window.location.pathname,
    ...campaignProperties,
  };
}

export function isAnalyticsConversionSuccess(
  responseOk: boolean,
  payload: { ok?: boolean; analyticsEligible?: boolean } | null,
) {
  return responseOk && payload?.ok === true && payload.analyticsEligible === true;
}

declare global {
  interface Window {
    umami?: {
      track?: (eventName: string, properties?: Record<string, string | number | boolean>) => void | Promise<unknown>;
    };
  }
}

export function trackEvent<Name extends AnalyticsEventName>(
  eventName: Name,
  properties: AnalyticsEventMap[Name],
) {
  try {
    const track = window.umami?.track;

    if (typeof track !== "function") {
      return;
    }

    const factualProperties = Object.fromEntries(
      Object.entries({
        ...(!("campaign" in properties) && "release_slug" in properties && properties.release_slug === onlyUCampaign.slug
          ? campaignAnalyticsProperties() : {}),
        ...properties,
      }).filter(([, value]) =>
        typeof value === "number" || typeof value === "boolean" ||
        (typeof value === "string" && value.length > 0),
      ),
    ) as Record<string, string | number | boolean>;

    const result = track(eventName, factualProperties);
    if (result) void Promise.resolve(result).catch(() => { /* Delivery is optional. */ });
  } catch {
    // Analytics must never interfere with the visitor experience.
  }
}
