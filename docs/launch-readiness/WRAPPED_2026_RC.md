# Broey. Wrapped 2026 release candidate

**Audio approved. Production activation and physical iPhone Safari verification are pending.** The publication boundary is Friday, December 4, 2026 at 12:00 a.m. EST (05:00 UTC). The candidate is local on `release/wrapped-2026`, based on GitHub `main` at `b3854f6`. The original candidate, `3d3921e`, is recoverable through the local tag `wrapped-2026-rc-3d3921e`.

## Launch blockers

1. **Production configuration and device check.** Set `BROEY_WRAPPED_2026_MASTER_URL=https://broey.net/api/wrapped/2026/master` and configure the separate encrypted runtime `BROEY_WRAPPED_2026_MASTER_KEY`. The sealed master uses the same App Platform and byte-range delivery used for OnlyU. Verify the approved bytes, `audio/mpeg`, byte ranges and seeking in the controlled preview. Repeat on physical iPhone Safari at the production boundary.
2. **Owner authorization and provider health.** Deployment and enabling `BROEY_WRAPPED_2026_LIVE=1` require authorization. The scheduled boundary still applies with the flag enabled. On December 3, App Platform listed app health as Degraded and reported 98% recent RAM usage. The existing site and release-audio endpoint responded. Recheck app health and available headroom before rollout, then monitor during the launch smoke test.

## Intended production changes

- Publish the existing 14-scene Field Notes experience, companion Journal, and existing homepage entry at the scheduled boundary. The same gate controls both routes, the homepage entry and the two sitemap entries. Review-only composition parameters are limited to the local review.
- Open Wrapped with a single **Start experience** control. The owner deferred the continuous soundtrack indefinitely. The cover and chapter changes initiate no background audio. Keep the development-only mix endpoint available for future work. A future soundtrack can use the shared player’s local playback handoff.
- Keep the record carousel and Through Open Skies on the root audio player across chapter and client-side route changes. Keep both collaboration excerpts and the kick sequencer user-initiated. They pause the root player while they play and stop when their chapter is left or the shared player takes over. An excerpt can return to an interrupted Through Open Skies session.
- Use the existing Broey portrait for both social cards, with route-specific copy and canonical URLs on `https://broey.net`. Use one shared set of verified artist credits for the listening scenes and Journal. The corrections are okgiorgio, Chris Lake before Amber Mark, and ultmt. before evil khari. The approved chapter and Journal compositions are otherwise preserved. [okgiorgio](https://www.deezer.com/artist/107552862) · [In My Head](https://www.deezer.com/track/3294771101) · [fonte.](https://www.deezer.com/track/3838394831)
- Package the in-use Wrapped visuals and VST media, and the encrypted MP3. The prototype, recovery reports, editable audio, VST ZIP and capture manifest, Studio tree, local configs, and unrelated gate and music-personalization work remain in their existing workspace. In production, the master endpoint shares the launch gate. The local mix endpoint remains limited to loopback development review.

## Final asset inventory

| Asset | Status |
| --- | --- |
| Wrapped background soundtrack | Deferred indefinitely by the owner. No soundtrack configuration is required for publication. |
| Through Open Skies | Owner-approved 256 kb/s stereo MP3, 4:19.60, 8,317,759 bytes, SHA-256 `80108dfda4587dac889f45de47937425e32c4685b1447a01da1e583d502252f8`. The encrypted build asset verified byte for byte after decryption. The key is kept separately from Git. |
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
- The compiled site returned 404 for Wrapped and Journal before the boundary, omitted both from the sitemap, and hid the homepage entry. After the boundary it served both routes and enabled both discovery surfaces with no mix setting. The millisecond boundary, missing and invalid master URLs, private visibility, launch flag and ignored legacy mix settings were checked in the gate test. The App Platform master route also requires the gate and the configured runtime key.
- Desktop and 390 × 844 mobile-touch Chromium passed silent entry, OnlyU and vultures excerpts, the 12-second excerpt cutoff, sequencer playback and chapter exit, instrument inspection, and Through Open Skies playback with the local full-length export served as an HTTPS browser fixture. The shared player kept playback across Wrapped, Journal and Home. The browser probes detected no concurrent audio sources, mix requests or uncaught errors.
- Windows WebKit in an iPhone 13 profile passed entry, both collaboration excerpts and chapter exits. The excerpts seek after metadata loads and begin from the tap handler. The full export played and persisted from the finale through Journal, Wrapped and Home using the local review endpoint. The Windows runner lacks Web Audio and could not play the intercepted HTTPS fixture. Physical iPhone Safari with the final hosted master remains pending.

## Deployment and rollback

1. Reconfirm the production rollback point. On December 3, DigitalOcean listed `ee6e67a6-161b-40bc-8a50-b0b591a7d7b4` as Success and Live Deployment, with component source `53801ab`, branch `main`, and autodeploy off. The local candidate includes the newer artwork already on GitHub `main` at `b3854f6`. After authorization, recheck remote `main` and fast-forward it to the exact tested candidate if its head is still the candidate base.
2. Preserve existing app and component variables and scopes, including origin, visibility, analytics, OnlyU, MailerLite, Turnstile and IndexNow. Add the Wrapped URL, the encrypted runtime-only key and the launch flag together. Apply the configuration, verify the successful deployment's checkout equals the authorized SHA, and confirm the master, Wrapped and Journal return 404 before 05:00 UTC while home and sitemap omit Wrapped. Verify production health and existing catalog playback. The gate opens per request at the boundary without another deploy.
3. At the boundary, verify the homepage entry, tagged landing links, chapter deep links, Journal, canonicals, preview images and sitemap. Check the hosted master’s MIME, 206 byte ranges, hash, playback, seek and persistence in Safari. The email requires separate approval for 9:00 a.m. EST. The social announcement is scheduled for noon EST. The promotional audio remains blu.
4. For a Wrapped-only incident, set `BROEY_WRAPPED_2026_LIVE=0` and apply the configuration. For a broader regression, use DigitalOcean Activity and roll back to the recorded successful deployment. Verify availability, catalog playback, hidden campaign surfaces and the restored app spec. Reconcile remote source before allowing another deployment. [DigitalOcean deployment rollback](https://docs.digitalocean.com/products/app-platform/how-to/manage-deployments/#roll-back-to-a-previous-deployment)
