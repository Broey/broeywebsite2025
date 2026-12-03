import { isSitePrivate } from "./site-visibility.ts";

const launchAt = Date.parse("2026-12-04T00:00:00-05:00");

function httpsAudio(value: string | undefined) {
  if (!value || !URL.canParse(value)) return undefined;
  const url = new URL(value);
  if (url.protocol === "https:" && !url.username && !url.password) return url.href;
}

export function publishedWrappedAudio(now = Date.now()) {
  if (now < launchAt || process.env.BROEY_WRAPPED_2026_LIVE !== "1" || isSitePrivate()) return null;
  const master = httpsAudio(process.env.BROEY_WRAPPED_2026_MASTER_URL);
  const mix = httpsAudio(process.env.BROEY_WRAPPED_2026_MIX_URL);
  if (!master || !mix || master === mix) return null;
  return { master, mix };
}
