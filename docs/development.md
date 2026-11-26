# Portfolio development guide

Next.js App Router portfolio with React, TypeScript, Tailwind CSS and GSAP.

## Local development

Run `npm ci`, then `npm run dev`. The preview is available at http://localhost:9002.
On Windows with PowerShell script execution disabled, use `npm.cmd` instead of `npm`.

## Checks

- `npm run typecheck` checks TypeScript.
- `npm run check:assets` checks image/icon/background/metadata paths against exact Git filename casing. This also runs automatically before production builds, with filesystem validation on hosts that omit Git metadata.
- `node --test scripts/project-layout-ready.test.mjs` checks loader bypass/fallback, font/layout readiness and animation setup cancellation during navigation.
- `node --test scripts/rendering-performance.test.mjs` checks video visibility, tab visibility, pending playback during navigation/hover changes and text-resize feedback.
- `node --test scripts/footer-reveal.test.mjs` checks desktop footer visibility, restored bottom-of-page visits, one-time playback and observer cancellation.
- `node --test scripts/project-cursor.test.mjs` checks custom cursors while scrolling within, between and outside cards with a stationary pointer, plus frame batching and navigation cleanup.
- `npm run lint` runs ESLint without an interactive setup prompt.
- `npm run build` creates a production build and checks lint/types.
- `npm run start -- -p 9003` serves that build for validation.
- `node scripts/check-site.mjs` checks pages, assets, metadata and case-image paths against port 9003. Set `SITE_CHECK_URL` to check a different local server.

Stop the development server before building: both commands use `.next`.

## Editing content

- Project card names, descriptions and tags: `src/lib/projects-data.ts`.
- Case-study pages: `src/components/projects/` and `src/app/projects/`.
- Search and social metadata: `src/lib/site-config.ts`.
- Images and icons: `public/`.
- Site URL: `NEXT_PUBLIC_SITE_URL` (see `.env.example`).

After replacing project WebPs, run `node scripts/prepare-project-images.mjs` to regenerate static responsive files, blur previews and `src/lib/project-image-manifest.json`. Keep original filenames exactly as Git records them; production paths are case-sensitive. `scripts/check-site.mjs` checks this alongside decoding and requesting every generated variant.

Firebase App Hosting configuration remains in `apphosting.yaml`; the portfolio itself does not require the Firebase client SDK or Genkit.

## Animation performance

Looping page videos use `ViewportVideo`; hover previews use `useVideoPlayback` with their hover state. Both pause outside the viewport and in hidden tabs. Hover videos start with `preload="none"`; on desktop hover devices they switch to `auto` within 400px of the viewport to prepare before hover. They retain the responsive image until playback starts, including when autoplay is denied. Playback visibility is observed once, so hover starts playback without waiting for a new observer callback. Leaving a card pauses without seeking back to the beginning. The logo marquee pauses outside the viewport too. Keep hover transitions on transforms instead of padding, and keep the philosophy highlight's opposing transforms: its moving clipping window reveals stationary text without animating `clip-path`. The text-fitting hook measures only when container width changes and batches resize notifications into one animation frame.

Both card lists share `useProjectCursor`. Cards register their labels and preview activation/reset callbacks. Pointer movement and scrolling (including nested scroll containers) share one live `elementFromPoint` hit-test per frame. Scrolling within a card keeps its custom label and preview active; scrolling another card beneath a stationary pointer switches the label and preview; scrolling outside the cards restores the native cursor. Blur, hidden tabs, pointer cancellation and disabling hover also clear the label. Dispose removes listeners, registrations and pending frames.

Validate scrolling, the pinned philosophy highlight, hover previews and returning from a background tab against a production build in Chrome and Safari. Compare DevTools performance traces on the same device before claiming a frame-rate improvement; build and unit checks alone cannot establish smoothness.

Known verification gap: an intermittent native loading cursor was reported in Chrome after the page appeared loaded, while Firefox behaved normally. Its cause remains unconfirmed. A production build is available for comparison; if it persists there, capture a Chrome performance/network trace before attributing it to a particular animation or loading request.

The desktop footer reveals once its unanimated bottom marker enters the viewport, with a one-pixel rounding tolerance. An IntersectionObserver follows the live layout instead of relying on a maximum-scroll offset measured during the first-visit loader. Its observer is removed on reveal, navigation or breakpoint changes. Mobile retains its existing section-entry reveal.

## First-visit loader

The first-visit loader combines a small 0-100 startup counter with wandering eyes adapted from Loading UI (MIT; see `docs/licenses/loading-ui.txt`). It uses an embedded 128px tile of the portfolio texture, so the loader background needs no image request. The larger eyes use the original Loading UI component and unchanged gaze/blink keyframes, with a 2.4-second cycle. Tailwind 4 container/gap utilities are expressed as native styles for this Tailwind 3 site. No reduced-motion rule disables the requested eye animation. The full page texture is preloaded for the reveal. Normal timing is 2.5 seconds: 1.63 seconds of smoothly eased counting, then the eyes and counter fade together with a 6px lift. After 220ms the 650ms cover fade overlaps that exit. The original eye keyframes are unchanged. The counter indicates the startup sequence, not bytes downloaded. The 3.5-second fallback still prevents a blocked cover. Entrance animations prepare before the cover fade, and scroll animations prepare during it. The page renders underneath with content hidden until the reveal.

Timing and the session key are in `src/lib/site-loader.ts`; the overlay is `src/components/shared/site-loader.tsx`. To replay it, use a new private browsing session. Returning visits and client navigation skip it. Without JavaScript the overlay remains hidden and content stays accessible.
