# Broey. Wrapped 2026 release candidate

**NO-GO for public launch.** The target is Friday, December 4, 2026 at 12:00 a.m. Eastern (05:00 UTC). The release candidate is local on `release/wrapped-2026`, based on production source `b3854f6`.

## Launch blockers

1. **Owner audio approval and hosting.** Identify or provide the final background mix. The workspace has a decodable full Through Open Skies master and web export. Confirm the web export for public use and supply the two distinct, stable HTTPS endpoints. Check unauthenticated byte-range playback, MIME type, duration, seeking, and the actual mix-to-master handoff. The edition stays closed if either URL is missing or if both URLs are identical.
2. **Production-equivalent smoke.** Check the final audio URLs and candidate on the authorized staging host, including real iPhone Safari playback and safe areas. Verify the effective host configuration, social cards, and prelaunch/postlaunch HTTP behavior before publishing campaign links. A separate local production-server launch was rejected by automatic approval review. Compiled production checks and the existing review server provided separate verification.

The prior production build still served the smaller OnlyU image during this audit. This candidate already includes the 3000 × 3000 owner-supplied image from `b3854f6`. Spotify and Pandora returned HTTP 400 and 404 respectively for the existing, owner-supplied vultures destinations in headless checks. Anghami returned a provider challenge. Confirm these in a normal browser or distributor account when convenient. Apple Music, TIDAL, YouTube, SoundCloud, Deezer and the all-platform link resolved, and the candidate carries the existing catalog configuration.

## Intended production changes

- Publish the existing 14-scene Field Notes experience, companion Journal, and existing homepage entry at the scheduled boundary. The same gate controls both routes, the homepage entry and the two sitemap entries. Review-only composition parameters are limited to the local review.
- Reuse the root audio player for Through Open Skies in Wrapped and Journal. Preserve chapter and mix behavior, including the user-initiated playback handoff. Carry the prototype's synchronous user-gesture start and pause support into the shared player.
- Use the existing Broey portrait for both social cards, with route-specific copy and canonical URLs on `https://broey.net`. Use one shared set of verified artist credits for the listening scenes and Journal. The corrections are okgiorgio, Chris Lake before Amber Mark, and ultmt. before evil khari. The approved chapter and Journal compositions are otherwise preserved. [okgiorgio](https://www.deezer.com/artist/107552862) · [In My Head](https://www.deezer.com/track/3294771101) · [fonte.](https://www.deezer.com/track/3838394831)
- Package only the in-use Wrapped visuals and VST media. The prototype, recovery reports, source audio, VST ZIP and capture manifest, Studio tree, local configs, and unrelated gate and music-personalization work remain in their existing workspace. The local audio endpoint returns 404 in the compiled production mode, even with review enabled.

## Final asset inventory

| Asset | Status |
| --- | --- |
| Wrapped background soundtrack | **Blocked.** No final independent mix or configured production URL found. Browser transitions passed with a known local audio fixture. |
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

- `npm ci`, `npm run build`, `npm run lint`, `npm run typecheck`, and `npm test` passed on Node 22.14.0. All 110 tests passed. Existing Browserslist and Node test-loader warnings were non-blocking.
- Executed the compiled production page and route modules before and at the launch boundary and with the mix missing. Verified publication gating, canonical/social definitions, sitemap entries, the homepage entry, all 14 scene definitions, review-parameter isolation and the disabled local media route.
- Targeted browser checks on the existing review server passed on desktop and emulated 320 × 568 and 390 × 844. Checks covered keyboard navigation, chapter index, deep links, Journal contents, reduced motion, VST enlargement, and persistent full-track playback across Wrapped, Journal and Home. The tested browser paths had zero unexpected console errors or failed requests. The mix fixture also passed record and excerpt pause/resume and master handoff.
- The 17 Journal external destinations resolved through the linked sites or their catalog endpoints. The live site returned 404 for Wrapped and Journal before launch, and its OnlyU and vultures audio endpoints returned valid 206 ranges. Production Umami script configuration is present in live HTML. Hosted final audio, rendered staging cards, live campaign ingestion and an end-to-end newsletter conversion remain unverified.

## Deployment and rollback

1. After authorization, build or stage this exact commit on DigitalOcean App Platform. Record the currently active successful deployment ID and configuration first. Compare remote `main` against the candidate base before integrating. Preserve existing production origin, public visibility, analytics, OnlyU audio key, MailerLite and Turnstile settings. Verify all `NEXT_PUBLIC_` values at build time.
2. Configure the two approved media URLs. Use an access-controlled preview for final playback QA. Set `BROEY_WRAPPED_2026_LIVE=1` only after the media checks and deployment authorization. The runtime gate waits until the scheduled boundary. Keep hosted masters and campaign links under embargo until their intended public availability.
3. At midnight Eastern, check the homepage entry, direct and referred landing URLs, chapter deep links, Journal, canonicals, preview images and sitemap. Confirm range playback on the CDN and persistent playback across routes. Verify the prior release focus and shared player on the rest of the site. Release campaign links after the smoke check passes.
4. For a Wrapped-only incident, set `BROEY_WRAPPED_2026_LIVE=0` and apply the host configuration. For a broader regression, roll back in DigitalOcean Deployment History to the recorded successful deployment and verify the homepage, catalog, player and unpublished routes. Reconcile the Git source or launch flag before resuming automatic deployments. [DigitalOcean deployment rollback](https://docs.digitalocean.com/products/app-platform/how-to/manage-deployments/#roll-back-to-a-previous-deployment)
