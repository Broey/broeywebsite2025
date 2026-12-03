# Broey. Wrapped 2026 release candidate

**Awaiting the approved production master and launch authorization.** The publication boundary is Friday, December 4, 2026 at 12:00 a.m. Eastern (05:00 UTC). The candidate is local on `release/wrapped-2026`, based on production source `b3854f6`. The original candidate, `3d3921e`, is recoverable through the local tag `wrapped-2026-rc-3d3921e`.

## Launch blockers

1. **Approved Through Open Skies master.** Confirm the web export for public use and supply its stable HTTPS URL as `BROEY_WRAPPED_2026_MASTER_URL`. Verify the actual endpoint’s unauthenticated byte-range playback, MIME type, duration and seeking. Complete the requested physical iPhone Safari playback and layout check with that URL on the authorized host.
2. **Owner authorization.** Deployment and enabling `BROEY_WRAPPED_2026_LIVE=1` are pending authorization. The scheduled boundary still applies when the flag is enabled.

## Intended production changes

- Publish the existing 14-scene Field Notes experience, companion Journal, and existing homepage entry at the scheduled boundary. The same gate controls both routes, the homepage entry and the two sitemap entries. Review-only composition parameters are limited to the local review.
- Open Wrapped with a single **Start experience** control. The owner deferred the continuous soundtrack indefinitely. The cover and chapter changes initiate no background audio. Keep the development-only mix endpoint available for future work. A future soundtrack can use the shared player’s local playback handoff.
- Keep the record carousel and Through Open Skies on the root audio player across chapter and client-side route changes. Keep both collaboration excerpts and the kick sequencer user-initiated. They pause the root player while they play and stop when their chapter is left or the shared player takes over. An excerpt can return to an interrupted Through Open Skies session.
- Use the existing Broey portrait for both social cards, with route-specific copy and canonical URLs on `https://broey.net`. Use one shared set of verified artist credits for the listening scenes and Journal. The corrections are okgiorgio, Chris Lake before Amber Mark, and ultmt. before evil khari. The approved chapter and Journal compositions are otherwise preserved. [okgiorgio](https://www.deezer.com/artist/107552862) · [In My Head](https://www.deezer.com/track/3294771101) · [fonte.](https://www.deezer.com/track/3838394831)
- Package only the in-use Wrapped visuals and VST media. The prototype, recovery reports, source audio, VST ZIP and capture manifest, Studio tree, local configs, and unrelated gate and music-personalization work remain in their existing workspace. The local audio endpoint returns 404 in the compiled production mode, even with review enabled.

## Final asset inventory

| Asset | Status |
| --- | --- |
| Wrapped background soundtrack | Deferred indefinitely by the owner. No soundtrack configuration is required for publication. |
| Through Open Skies | Local 24-bit / 48 kHz stereo WAV, 4:19.56, and 256 kb/s stereo MP3, 4:19.60, both decoded end to end. The MP3 is the review export. Public URL and final approval are outstanding. |
| Release art | Verified blu. and FREE (1200 px square), vultures (2400 px), OnlyU (3000 px). OnlyU matches the current production-source commit byte for byte. |
| Photography and listening assets | Verified 1440 × 1800 Broey portrait, seven local artist portraits, eight listening covers, and both collaboration treatments. |
| VST media | Drum Grid, SEQ-16 and HARMONY stills validated at native sizes. All three silent WebM demonstrations decoded. |
| Broey.net carousel | Approved 1600 × 1184 still, silent H.264 motion clip and animated WebP fallback validated. Fallback is 3.4 MB and loads in the carousel chapter when needed. |
| Beyond Sound, finale, fonts | Existing interactive ribbon and bundled texture, sky photograph and night visual. The edition uses installed system font stacks with local fallbacks. No remote font fetch is required. |

## Analytics

| Interaction | Existing coverage |
| --- | --- |
| Wrapped entry, referral and Journal | Umami automatic pageviews and referrer/UTM reporting. Wrapped retains campaign parameters during chapter turns. Chapter query changes can also become pageviews, so use the entry URL or session entry for campaign counts. |
| Chapter progression and experience completion | Scene URLs provide indirect progression. The approved renderer has no dedicated progression or completion events. Reaching the finale by deep link cannot establish a completed experience. |
| Through Open Skies play and completion | Neither is emitted for this track. The shared transport emits those events for tracks with analytics metadata. |
| Release navigation | Automatic release-page views. Existing tracked site surfaces emit `release_open`. Wrapped and Journal handoffs use plain links. |
| Music-platform clicks | Existing catalog and release service buttons emit `streaming_click`. Direct Journal and Wrapped discovery links use plain anchors. |
| Newsletter conversion | Provider-confirmed signup is tracked by existing `newsletter_signup` and `newsletter_signup_success` events. Count one event family for reporting. Provider delivery and ingestion were not exercised with a real subscriber. |

No tracking changes are required for launch. Any future instrumentation should reuse the existing event architecture and avoid counting pageviews or conversions twice. The tracker loads once in public production builds with both Umami settings and permits collection on `broey.net`. Development and private previews do not load it. For internal testing on the production hostname, set `localStorage.setItem('umami.disabled', '1')` before visiting the campaign in that browser. Use a dedicated reporting property if test traffic must be measured. [Umami SPA tracking](https://docs.umami.is/docs/guides/track-single-page-apps) · [Exclude internal visits](https://docs.umami.is/docs/exclude-my-own-visits)

## Verification

- The production build, lint, typecheck and all 110 repository tests passed on Node 22.14.0.
- The compiled site returned 404 for Wrapped and Journal before the boundary, omitted both from the sitemap, and hid the homepage entry. After the boundary it served both routes and enabled both discovery surfaces with no mix setting. The millisecond boundary, missing and invalid master URLs, private visibility, launch flag and ignored legacy mix settings were checked in the gate test. The development-only master endpoint returned 404 in production mode.
- Desktop and 390 × 844 mobile-touch Chromium passed silent entry, OnlyU and vultures excerpts, the 12-second excerpt cutoff, sequencer playback and chapter exit, instrument inspection, and Through Open Skies playback with the local full-length export served as an HTTPS browser fixture. The shared player kept playback across Wrapped, Journal and Home. The browser probes detected no concurrent audio sources, mix requests or uncaught errors.
- Windows WebKit in an iPhone 13 profile passed entry, both collaboration excerpts and chapter exits. The excerpts seek after metadata loads and begin from the tap handler. The full export played and persisted from the finale through Journal, Wrapped and Home using the local review endpoint. The Windows runner lacks Web Audio and could not play the intercepted HTTPS fixture. Physical iPhone Safari with the final hosted master remains pending.

## Deployment and rollback

1. After authorization, build or stage this exact commit on DigitalOcean App Platform. Record the currently active successful deployment ID and configuration first. Compare remote `main` against the candidate base before integrating. Preserve existing production origin, public visibility, analytics, OnlyU audio key, MailerLite and Turnstile settings. Verify all `NEXT_PUBLIC_` values at build time.
2. Configure the one approved master URL. Use a controlled preview for final playback QA. Set `BROEY_WRAPPED_2026_LIVE=1` after the media checks and deployment authorization. The runtime gate waits until the scheduled boundary. Keep the hosted master and campaign links under embargo until their intended public availability.
3. At midnight Eastern, check the homepage entry, direct and referred landing URLs, chapter deep links, Journal, canonicals, preview images and sitemap. Confirm range playback on the CDN and persistent playback across routes. Verify the prior release focus and shared player on the rest of the site. Release campaign links after the smoke check passes.
4. For a Wrapped-only incident, set `BROEY_WRAPPED_2026_LIVE=0` and apply the host configuration. For a broader regression, roll back in DigitalOcean Deployment History to the recorded successful deployment and verify the homepage, catalog, player and unpublished routes. Reconcile the Git source or launch flag before resuming automatic deployments. [DigitalOcean deployment rollback](https://docs.digitalocean.com/products/app-platform/how-to/manage-deployments/#roll-back-to-a-previous-deployment)
