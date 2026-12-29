# `/make-plan` Handoff Prompt (`DESIGN-IS-2026-12-12`)

```markdown
/make-plan Redesign Kad Kahwin Motion (`/` and `/admin` at `majlisalya.iemanalya.com`). Current design failed audit at 13/30 with critical gaps in principles #8 Thorough Down to the Last Detail (0/3), #9 Environmentally Friendly (0/3), #3 Aesthetic (1/3), #4 Understandable (1/3), and #10 As Little Design As Possible (1/3).

Verdict paragraph (quoted from 03-verdict.md):
> Kad Kahwin Motion preserves authentic physical-card aesthetics and zero-DB utility, but requires an architectural and interaction REDESIGN (13/30) to eliminate its 17.41 MB eager payload, always-on WebGL loop, unpausable timeline friction, and systemic accessibility and state-handling gaps.

Why redesign and not refine: Both resource efficiency (#9: 17.41 MB eager payload + unconditional WebGL Bloom loop) and execution thoroughness (#8: missing loading/error boundaries, keyboard traps, dialog semantics, contrast boundaries, and sub-44px controls across both routes) scored 0/3 and require replacing the core rendering, asset-loading, and playback control architecture rather than tweaking styles.

Preserve from current design (MUST be non-empty):
- Exact physical-card brand palette (`--plum: #6D1D46`, `--olive: #3D4A26`, `--charcoal: #2B2B2B`, `--white: #FFFFFF`, `--card-bg: #FAF9F7`, `--studio-bg: #EAE7E2`, `--studio-border: #D4CFC7`) and Google Fonts stack (`Bonheur Royale`, `Cormorant Garamond`, `Lora`, `Montserrat`) with zero `text-transform: uppercase` or `lowercase` (`src/index.css:3-18`, `index.html:36-45`).
- Physical-card UI signatures: solid plum `.guest-pill` (`src/index.css:73-79`) and two-column plum `.info-card` with white hairline dividers and crisp vector QR frame (`src/index.css:82-166`).
- All verified wedding data in `public/wedding.config.json:1-89`, standalone ISO/IEC 18004 vector QR generator in `src/lib/qr.ts:1-503`, 6 scene artworks (`public/assets/scene-0-envelope.jpeg`..`scene-5-closing.jpeg`), piano BGM (`public/audio/wedding-bgm.mp3`), preserved physical print card (`public/print/`), and 100% static Cloudflare Pages deployment (`public/_redirects`, `wrangler.toml`).

Discard (MUST be non-empty):
- Eager loading of all 6 high-res JPEGs (9.67 MB), `preload="auto"` 6.30 MB MP3, and unconditional `frameloop="always"` 5-package WebGL + Bloom pipeline for 6 static 2D scenes (`src/components/StageCanvas.tsx:28-54`, `src/components/StationeryPlane.tsx:14`, `src/hooks/useBackgroundAudio.ts:21`, `package.json:12-22`). Evidence: caused 0/3 on principle #9 (17.41 MB initial payload) and forced `15s+` / blank `fallback={null}` initial load with zero `prefers-reduced-motion` support.
- Unpausable 45s timeline with blind 3px `ProgressScrubber` (no Play/Pause button, no chapter labels, no keyboard scrubbing, and dock drawers failing to pause playback) plus `AudioToggle` window-level `pointerdown`-vs-`click` autoplay race (`src/components/ProgressScrubber.tsx:25-56`, `src/pages/InvitationPage.tsx:25-41`, `src/hooks/useBackgroundAudio.ts:75-110`). Evidence: caused failures on principles #2 and #4.
- Ephemeral Scene 4 CTA (`~5.5s` visibility) and duplicated Google Maps / QR / contact blocks split between Scene 4 overlay and `BottomDock` drawers (`src/components/SceneOverlays.tsx:218-278`, `src/components/DockDrawers.tsx:114-170`), along with dead exported hooks/fields and drifted `FALLBACK_CONFIG` (`src/hooks/useWeddingConfig.ts:4-82`). Evidence: caused 1/3 on principle #10.
- Sub-44px tap targets with `<8px` gaps, 24 fragmented font sizes, `<3:1` input/track borders, `<4.5:1` placeholders, missing `<h1>`/skip-link/focus-trap/`focus-visible`/ErrorBoundary, and mixed Malay/English developer jargon across `/` and `/admin` (`src/components/BottomDock.tsx:15-19`, `src/components/DockDrawers.tsx:72-88,227-296`, `src/pages/AdminStudio.tsx:114,121,290,483-492`). Evidence: caused 0/3 on principle #8, 1/3 on #3, and 1/3 on #4.

Top 5 moves from the audit (verbatim):
1. #9 Environmentally Friendly (0/3) — Cut initial payload and GPU waste by an order of magnitude: Replace the 17.41 MB eager load and unconditional `frameloop="always"` Bloom loop with compressed progressive WebP/AVIF scene assets (<1.5 MB total), `preload="none"` audio fetched only when played, demand-framed rendering or lightweight CSS/canvas watercolor transitions, and full `prefers-reduced-motion` support. Evidence: `src/components/StationeryPlane.tsx:14`, `src/hooks/useBackgroundAudio.ts:21`, `src/components/StageCanvas.tsx:28-54`, `dist/assets/three-vendor-j_HGHPDu.js` (1.40 MB initial JS, 9.67 MB JPEGs, 6.30 MB MP3).
2. #8 Thorough Down to the Last Detail (0/3) — Close all error, loading, accessibility, and tap-size gaps: Add a real loading indicator, React `ErrorBoundary`, `webglcontextlost` recovery, guarded `generateQrSvg` length handling, clipboard fallback feedback, dialog Escape/focus-trap/restore, `focus-visible` rings, skip-link, semantic `<h1>`, keyboard-accessible `/admin` file upload, >=3:1 borders & >=4.5:1 placeholders, and >=44px tap targets with >=8px gaps across `/` and `/admin`. Evidence: `src/components/StageCanvas.tsx:43`, `src/components/DockDrawers.tsx:72-88,227-296`, `src/pages/AdminStudio.tsx:290,483-492`, `src/lib/qr.ts:141-143`, live 320px/390px/1280px measurements.
3. #4 Understandable (1/3) & #2 Useful (2/3) — Make timeline playback and audio predictable in plain Malay: Add an explicit Play/Pause control, auto-pause the timeline when a dock drawer opens, expose labeled chapter jumps plus keyboard arrow scrubbing (`aria-valuenow`, `onKeyDown`), fix the `AudioToggle` `pointerdown`-vs-`click` race, and replace all mixed Malay/English labels and surfaced technical errors with consistent natural Malay. Evidence: `src/components/ProgressScrubber.tsx:25-56`, `src/pages/InvitationPage.tsx:25-41`, `src/hooks/useBackgroundAudio.ts:75-110`, `src/pages/AdminStudio.tsx:114,121,298`.
4. #3 Aesthetic (1/3) — Unify the visual scale and fix 320px/embed edge cases: Collapse the 24 fractional px font sizes and 38 hex/alpha values into a tight typographic/color system (wiring `--olive`), shorten or resize `BottomDock` labels so `"Salam Kaut"` never truncates at 320px, center Scene 4 symmetrically, and add a styled fallback card behind the Google Maps iframe. Evidence: `dist/assets/index-DMfrlPWo.css`, `src/components/BottomDock.tsx:15-19`, `src/components/SceneOverlays.tsx:214`, `src/components/DockDrawers.tsx:114-120`.
5. #10 As Little Design As Possible (1/3) — Eliminate redundant UI and dead code: Consolidate duplicated Scene 4 vs Lokasi/Hubungi actions, remove unused timeline/camera/export/QR symbols and `FALLBACK_CONFIG` drift, clarify `/admin` A6 PDF framing and client-side PIN scope honestly, and prune unused emitted jsPDF chunks. Evidence: `src/components/SceneOverlays.tsx:218-278`, `src/components/DockDrawers.tsx:114-170`, `src/hooks/useMasterTimeline.ts:262-274`, `src/hooks/useWeddingConfig.ts:4-82`, `src/lib/exporter.ts:106-108`.

Redesign principles in priority order:
1. #9 Environmentally Friendly — Initial guest route JS <250 KB gzip (or <100 KB without WebGL overhead), progressive compressed scene images <1.5 MB total, audio fetched only on play, demand-driven frames (0 GPU burn when idle/paused/reading), and `prefers-reduced-motion` honored cleanly.
2. #8 Thorough Down to the Last Detail — Every interactive target >=44×44px with >=8px spacing across 320px, 390px, 1280px, and 1440px; every state (empty, loading, error, success, focus, disabled) designed and keyboard-accessible.
3. #4 Understandable & #2 Useful — Guests control playback (Play/Pause, labeled scene steppers, keyboard scrubber), drawers auto-pause playback, audio toggle never races first-tap playback, and 100% of copy uses consistent, plain Bahasa Melayu with zero technical jargon.

Deliverables for the plan:
- New lightweight information architecture & progressive asset pipeline (not derived from the 17.41 MB eager WebGL setup)
- New primary playback & drawer flow (labeled chapter navigation + persistent action dock + non-duplicated Scene 4 presentation)
- Unified token table (capped type scale, wired `--olive`, >=3:1 border tokens, >=4.5:1 placeholder tokens)
- Complete States & Accessibility checklist (empty, loading, error, success, focus, disabled, `prefers-reduced-motion`, 320px/390px/1280px/1440px tap-size verification)
- Migration path for `/admin` 1080×1920 image & PDF exporter (direct canvas/DOM compositing without unused `html2canvas`/`purify` jsPDF bloat, honest A6 crop option & client-side PIN disclosure)
- Cutover criteria (`majlisalya.iemanalya.com` verified live with <2.5 MB first-load weight, 0 console errors, 0 WCAG A/AA failures, and intact `/print/` physical card)

Anti-patterns to guard against (specific to REDESIGN):
- Porting the 17.41 MB eager WebGL texture/Bloom architecture under new CSS styling
- Keeping both old and new playback/canvas pipelines behind a feature flag indefinitely
- Redesigning to follow visual trends instead of preserving the exact physical card tokens and fixing #8 and #9
- Dropping any item from the Preserve list above
```
