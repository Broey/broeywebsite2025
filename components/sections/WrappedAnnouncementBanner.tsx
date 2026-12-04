"use client";

import Link from "next/link";
import { trackWrappedEvent } from "@/lib/wrapped-analytics";
import styles from "./WrappedAnnouncementBanner.module.css";

function trackBannerClick() {
  trackWrappedEvent("wrapped_home_banner_click", "home", {});
}

export function WrappedAnnouncementBanner() {
  return (
    <Link
      className={styles.banner}
      href="/wrapped/2026"
      prefetch={false}
      onClick={trackBannerClick}
      onAuxClick={(event) => { if (event.button === 1) trackBannerClick(); }}
    >
      <strong className={styles.title}>Wrapped 2026</strong>
      <span className={styles.tagline}>{" — A year in retrospect."}</span>
      <span>{" — "}</span>
      <span className={styles.action}>
        Explore<span className={styles.mobileCopy}> the year</span>{" "}
        <span aria-hidden="true">→</span>
      </span>
    </Link>
  );
}
