# Redesign Implementation Plan: Kad Kahwin Motion (`majlisalya.iemanalya.com`)

**Audit Anchor:** `DESIGN-IS-2026-12-12` (Verdict: **REDESIGN**, Total Score: **13/30** — #8 Thorough `0/3`, #9 Environmentally Friendly `0/3`, #3 Aesthetic `1/3`, #4 Understandable `1/3`, #10 As Little Design As Possible `1/3`).

## Primary Goal

A wedding guest opening `https://majlisalya.iemanalya.com` on a 320px phone sees the ivory cotton-paper envelope load nearly instantly, reads every scene at their own pace with clear Bahasa Melayu controls and zero motion or keyboard traps, and completes venue navigation, RSVP, or host contact without friction, while hosts on `/admin` export crisp 1080×1920 cards and 6-page PDFs with honest labels and zero unused bundle bloat.

---

## Preserve & Discard Boundaries

### Preserve
- Exact physical-card brand palette (`#6D1D46` plum, `#3D4A26` olive, `#2B2B2B` charcoal, `#FFFFFF` white, `#FAF9F7` ivory cotton paper, `#EAE7E2` studio backdrop, `#D4CFC7` decorative stone divider) and Google Fonts stack (`Bonheur Royale`, `Cormorant Garamond`, `Lora`, `Montserrat`) with zero `text-transform: uppercase` or `lowercase`.
- Signature physical-card components: solid plum `.guest-pill` and two-column plum `.info-card` with crisp white hairlines and vector QR frame.
- Verified wedding data in `public/wedding.config.json`, standalone ISO/IEC 18004 vector QR engine in `src/lib/qr.ts`, 6 scene artworks (`scene-0-envelope` through `scene-5-closing`), piano BGM (`public/audio/wedding-bgm.mp3`), preserved physical A6 print card (`public/print/`), and static Cloudflare Pages setup (`public/_redirects`, `wrangler.toml`).

### Discard
- Eager loading of all 6 high-res JPEGs (`9.67 MB`), `preload="auto"` `6.30 MB` MP3, and unconditional `frameloop="always"` 5-package Three.js + Bloom + GSAP pipeline (`1.40 MB` initial JS) for 6 static 2D scenes.
- Unpausable 45s timeline with blind 3px `ProgressScrubber` (no Play/Pause button, no chapter labels, no keyboard scrubbing, and dock drawers failing to pause playback) plus the `AudioToggle` window-level `pointerdown`-vs-`click` autoplay race.
- Ephemeral `5.5s` Scene 4 `"Buka Google Maps"` CTA and duplicated Google Maps / QR / contact blocks split between Scene 4 overlay and `BottomDock` drawers, plus dead exports/fields and drifted `FALLBACK_CONFIG`.
- Sub-44px tap targets with `<8px` gaps, 24 fragmented font sizes, `<3:1` input/track borders, `<4.5:1` placeholders, missing `<h1>`/skip-link/focus-trap/`focus-visible`/`ErrorBoundary`, and mixed Malay/English developer jargon across `/` and `/admin`.

---

## Phase 0: Documentation Discovery

> **How this serves the primary goal:** Grounds every dependency removal, image compression step, Tailwind v4 token, jsPDF externalization, and WAI-ARIA pattern in verified installed library code so execution hits zero broken APIs or contrast regressions.

### Allowed APIs & Verified Signatures

1. **Image Encoding (`ffmpeg` — `Gyan.FFmpeg` installed):**
   - Command: `ffmpeg -y -loglevel error -i <input.jpeg> -vf "scale=1080:1920:flags=lanczos" -c:v libwebp -quality 82 -compression_level 6 <output.webp>`
   - Verified workspace benchmark on all 6 scene files:
     - `scene-0-envelope`: `2,186.9 KB` JPEG → `81.7 KB` WebP (`1080×1920`)
     - `scene-1-cover`: `673.8 KB` JPEG → `130.8 KB` WebP (`1080×1920`)
     - `scene-2-hosts`: `1,963.1 KB` JPEG → `120.3 KB` WebP (`1080×1920`)
     - `scene-3-couple`: `675.0 KB` JPEG → `127.7 KB` WebP (`1080×1920`)
     - `scene-4-venue`: `1,937.1 KB` JPEG → `116.5 KB` WebP (`1080×1920`)
     - `scene-5-closing`: `2,007.2 KB` JPEG → `126.1 KB` WebP (`1080×1920`)
     - Total: **`9.22 MiB` JPEGs → `703 KB` WebP** (`92.6%` reduction; initial Scene 0 image is `81.7 KB`).

2. **Tailwind CSS v4.3.5 (`node_modules/tailwindcss/index.css`, `theme.css`):**
   - Cascade order emitted by `@import "tailwindcss";`: `@layer theme, base, components, utilities;`.
   - `@theme { ... }`: supports `--color-olive: #3D4A26;` without colliding with Tailwind's `olive-50..950` scale (`theme.css:286-296`), `--text-*: initial;` to purge unused default sizes, and nested 4-part descriptors (`--text-<name>`, `--text-<name>--line-height`, `--text-<name>--letter-spacing`, `--text-<name>--font-weight`).
   - `@theme inline { --color-studio-bg: var(--studio-bg); --color-studio-caption: var(--studio-caption); }`: avoids baking `#EAE7E2` into `color-mix()` fallbacks for dark mode.
   - `@utility font-script { ... }` and `@utility focus-ring { &:focus-visible { outline: 2px solid var(--color-plum); outline-offset: 2px; } }`: compiles into `@layer utilities`.
   - `@layer base` & `@layer components`: ALL resets (`html`, `body`) and custom component classes (`.frosted-chrome`, `.stage-frame`, `.guest-pill`, `.info-card`, `.eq-bar`, `.drawer-scroll`) MUST live inside `@layer base` or `@layer components` so utilities and `@media (prefers-reduced-motion: reduce)` are never overridden by unlayered rules.
   - Native Tailwind v4 variants verified: `sr-only`, `focus-within:outline-2`, `has-focus-visible:outline-2`, `motion-reduce:animate-none`.

3. **React 19.1.0 (`node_modules/@types/react/index.d.ts:2948`):**
   - Native `inert?: boolean` on JSX HTML elements (`HTMLAttributes`).
   - Class `ErrorBoundary` implementing `static getDerivedStateFromError(error: Error)` and `componentDidCatch`.
   - `React.lazy` + `Suspense` isolating `/admin` export dependencies off the public `/` route.

4. **jsPDF 4.2.1 & Vite 6.4.6 (`node_modules/jspdf/README.md:146-165`, `node_modules/jspdf/types/index.d.ts`, `node_modules/vite/dist/node/chunks/dep-Cohbwjf9.js:45946-45985`):**
   - Named import: `import { jsPDF } from 'jspdf';`
   - Methods used: `new jsPDF(options)`, `doc.addPage(format, orientation)`, `doc.setFillColor(r, g, b)`, `doc.rect(x, y, w, h, 'F')`, `doc.addImage(imageData, format, x, y, w, h, alias, 'FAST')`, `doc.save(filename)`.
   - Chunk elimination: `optimizeDeps: { exclude: ['html2canvas', 'dompurify', 'canvg'] }` + `build.rollupOptions.external: ['html2canvas', 'dompurify', 'canvg']` in `vite.config.ts` removes all `394,352 B` (`113.55 KiB` gzip) of unused dynamic chunks (`html2canvas.esm`, `purify.es`, `canvg/index.es`).

5. **html-to-image 1.11.13 (`node_modules/html-to-image/lib/types.d.ts:1-96`, `es/`):**
   - Named imports: `import { toCanvas, getFontEmbedCSS } from 'html-to-image';`
   - Batch-safe options: `{ width: 360, height: 640, pixelRatio: 3, backgroundColor: 'transparent', cacheBust: false, fontEmbedCSS }` (`getFontEmbedCSS(overlayEl)` called once per 6-frame batch; `skipFonts` left `false`/omitted so Google Fonts embed cleanly).

6. **WAI-ARIA APG & Live Regions:**
   - **Slider (`PlaybackControls`):** `role="slider"`, `tabIndex={0}`, `aria-label`, `aria-orientation="horizontal"`, `aria-valuemin={0}`, `aria-valuemax={45}`, `aria-valuenow` (updated once per integer second via DOM `setAttribute`), `aria-valuetext`, `ArrowLeft/Right/Up/Down` (`±1s`), `PageUp/PageDown` (`±5s`), `Home` (`0s`), `End` (`45s`) with `e.preventDefault()`.
   - **Modal Dialog (`DockDrawers`):** `id="dock-drawer-panel"`, `role="dialog"`, `aria-modal="true"`, `aria-labelledby="dock-drawer-title"`, `tabIndex={-1}`, `Escape` closes, `Tab`/`Shift+Tab` traps focus inside `[a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])]`, initial focus moves inside on open, focus restores to triggering `BottomDock` button on close, `inert={Boolean(activeTab)}` on background layers.
   - **Tabs (`AdminStudio`):** `role="tablist"`, `role="tab"`, `aria-selected`, `aria-controls="admin-stage-panel"`, roving `tabIndex={isActive ? 0 : -1}`, `ArrowLeft/Right/Home/End`, paired with `role="tabpanel"` `aria-labelledby`.
   - **File Upload (`AdminStudio`):** `<label htmlFor="qr-override-file" className="... has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-plum">` + `<input id="qr-override-file" type="file" className="sr-only" ... />`.
   - **Live Regions:** Always-mounted `role="status" aria-live="polite" aria-atomic="true"` and `role="alert" aria-live="assertive" aria-atomic="true"` containers.

### Unified Token & Contrast Specification (WCAG 2.1 Verified)

| Token / Usage | Value | Ratio on `#FAF9F7` | Ratio on `#FFFFFF` | Ratio on `#EAE7E2` | Rule |
|---|---|---|---|---|---|
| `--color-plum` (`#6D1D46`) | `#6D1D46` | `10.43:1` | `10.97:1` | `8.89:1` | Brand accent, pill, info card (`#FFFFFF` on `#6D1D46`: `10.97:1`) |
| `--color-olive` (`#3D4A26`) | `#3D4A26` | `9.05:1` | `9.52:1` | `7.72:1` | Script names, quotes, secondary action (`#FFFFFF` on `#3D4A26`: `9.52:1`) |
| `--color-charcoal` (`#2B2B2B`) | `#2B2B2B` | `13.46:1` | `14.16:1` | `11.48:1` | Primary text ink |
| `--color-muted` (`#5C5750`) | `#5C5750` | `6.80:1` | `7.16:1` | `5.80:1` | Secondary metadata on light surfaces |
| `--color-placeholder` (`#76716A`) | `#76716A` | `4.60:1` | `4.84:1` | — | Input/textarea placeholder (`>=4.5:1` AA pass) |
| `--color-ui-border` (`#948F87`) | `#948F87` | `3.05:1` | `3.21:1` | — | Interactive input/button/scrubber-track boundaries (`>=3.0:1` pass) |
| `--color-ui-border-studio` (`#8A847C`) | `#8A847C` | `3.52:1` | `3.70:1` | `3.00:1` | Interactive buttons sitting directly on `#EAE7E2` |
| `--color-studio-border` (`#D4CFC7`) | `#D4CFC7` | `1.47:1` | `1.55:1` | `1.26:1` | **Decorative non-interactive hairlines ONLY** |
| Dark `--studio-bg` / `--studio-caption` | `#1E1A1D` / `#C4BCB4` | `16.35:1` frame | — | `9.17:1` on `#1E1A1D` | Outer desktop backdrop only; never place `#6D1D46`/`#3D4A26` directly on `#1E1A1D` |

**Capped 8-Step Type Scale (`--text-*: initial`):**
- `micro`: `11px` (`0.6875rem` / `1.25`)
- `caption`: `12px` (`0.75rem` / `1.4`)
- `ui`: `13px` (`0.8125rem` / `1.4`)
- `body`: `14px` (`0.875rem` / `1.5`)
- `subhead`: `16px` (`1rem` / `1.35`)
- `title`: `20px` (`1.25rem` / `1.25`)
- `display`: `38px` (`2.375rem` / `1.1`)
- `hero`: `52px` (`3.25rem` / `1.02`)

**320px BottomDock Horizontal Geometry:**
- `px-1` (`4px` outer padding × 2 = `8px`) + `grid-cols-5 gap-2` (`8px` gap × 4 = `32px`) → `(320 - 40) / 5 = 56.0px` per tab, `min-h-[44px]`.
- Short natural Malay labels at `11px` (`text-micro`): `Lokasi`, `Jadual`, `RSVP`, `Hadiah`, `Hubungi` (widest `Hubungi` ~`49.6px` fits inside `52px` inner width with zero truncation).

### Anti-Patterns to Avoid
- Never leave resets or `.frosted-chrome`/`.eq-bar` unlayered in Tailwind v4 CSS.
- Never use `resolve.alias` with `false` in Vite, never externalize `fflate` or `fast-png`, never call `doc.html` or `doc.addSvgAsImage`.
- Never import `src/lib/exporter.ts`, `jspdf`, or `html-to-image` from `/` routes outside lazy `AdminStudio`.
- Never set `skipFonts: true` or omit `pixelRatio: 3` in `toCanvas`, never set `cacheBust: true` during batch export, and always check `domNode instanceof HTMLElement` inside `filter`.
- Never combine a dynamic `aria-label` with `aria-pressed` on `AudioToggle`.
- Never keep old WebGL/GSAP code behind a feature flag.

---

## Phase 1: Progressive Asset Pipeline & Dependency Strip

> **How this serves the primary goal:** Eliminates over 15 MB of eager mobile download and 316 KiB gzip of unused 3D/animation JS so the envelope loads almost instantaneously even on slow mobile networks.

### What to Implement
1. **Compress 6 Scene Artworks to `1080×1920` WebP + Generate Compact OG Image:**
   - Run the Phase 0 `ffmpeg` command across `public/assets/scene-0-envelope.jpeg`..`scene-5-closing.jpeg` to produce `public/assets/scene-0-envelope.webp`..`scene-5-closing.webp` (`~703 KB` combined).
   - Generate one compact `public/assets/og-cover.jpg` (`900×1600` or `720×1280` JPEG at quality 80, `<150 KB`) from `scene-0-envelope.jpeg` for social OpenGraph/Twitter previews.
   - Delete the 6 multi-megabyte `public/assets/scene-*.jpeg` files. Leave `public/print/assets/front-bg.jpeg`, `public/print/assets/back-bg.jpeg`, and `public/audio/wedding-bgm.mp3` completely untouched.
2. **Remove 3D & GSAP Dependencies and Files:**
   - Run `npm uninstall three @react-three/fiber @react-three/drei @react-three/postprocessing postprocessing @types/three gsap`.
   - Delete `src/components/StageCanvas.tsx`, `src/components/StationeryPlane.tsx`, `src/components/CameraRig.tsx`, `src/components/DustParticles.tsx`, and `src/shaders/stationeryShader.ts`.
3. **Update `vite.config.ts`:**
   - Copy the verified Phase 0 Vite config block (`optimizeDeps.exclude` and `build.rollupOptions.external` for `['html2canvas', 'dompurify', 'canvg']`, and `manualChunks: { 'export-vendor': ['jspdf', 'html-to-image'] }`).

### Documentation References
- Phase 0 `ffmpeg` benchmark & Vite 6.4.6 externalization snippet (`node_modules/jspdf/README.md:146-165`, `vite.config.ts:1-26`).

### Verification Checklist
- `Get-ChildItem public/assets/*.webp` totals `<= 1.0 MB` and `scene-0-envelope.webp <= 120 KB`.
- `package.json` contains zero Three.js, React Three Fiber, Drei, Postprocessing, or GSAP dependencies.
- `public/print/assets/front-bg.jpeg` and `back-bg.jpeg` remain intact.

### Anti-Pattern Guards
- Do not externalize `fflate` or `fast-png`.
- Do not leave removed packages inside `manualChunks` in `vite.config.ts`.

---

## Phase 2: Unified Design Tokens, Tailwind v4 Cascade, Config & Guarded QR

> **How this serves the primary goal:** Enforces a cohesive physical-card visual system with WCAG-compliant borders, placeholders, focus rings, dark outer desktop chrome, and crash-proof QR generation.

### What to Implement
1. **Rewrite `src/index.css`:**
   - Copy the verified Phase 0 Tailwind v4 `@theme`, `@theme inline`, `@utility font-script`, `@utility focus-ring`, `@layer base`, and `@layer components` skeleton.
   - Add CSS classes inside `@layer components` for `.frosted-chrome`, `.stage-frame`, `.guest-pill`, `.info-card`, `.info-qr-col`, `.qr-frame`, `.qr-caption`, `.info-details-col`, `.info-label`, `.info-value`, `.info-divider`, `.drawer-scroll`, and GPU-lightweight `.scene-kenburns`, `.scene-sheen`, and `.watercolor-fade` (all gated by `@media (prefers-reduced-motion: reduce)` inside `@layer components`).
   - Expose `--dock-height: 60px;` in `:root` so `DockDrawers` aligns dynamically with the 44px-tall dock.
2. **Update `index.html`:**
   - Update `og:image` and `twitter:image` to `https://majlisalya.iemanalya.com/assets/og-cover.jpg`.
   - Keep `<html lang="ms">`, canonical `https://majlisalya.iemanalya.com`, and `crossorigin="anonymous"` Google Fonts `<link>` tags.
3. **Sync Config & Remove Drift (`public/wedding.config.json`, `src/hooks/useWeddingConfig.ts`, `src/types/config.ts`):**
   - Fix `"baraqah"` → `"barakah"` in both `public/wedding.config.json` and `FALLBACK_CONFIG`.
   - Standardize Malay dress code swatch labels (`Plum`, `Zaitun`, `Putih Gading`, `Kelabu Batu`) and Malay wishlist notes (`seramik neutral`, `Saiz Ratu`, `Kain kapas lembut`).
   - Synchronize `FALLBACK_CONFIG.wishlist` to match all 4 items in `public/wedding.config.json` and replace unused `loaded` state with `isConfigLoading` or remove dead exports cleanly.
4. **Harden `src/lib/qr.ts`:**
   - Add `generateQrSvgSafe(text: string, options?: QrSvgOptions): { svg: string | null; error: string | null }` catching version-10 length errors and returning `{ svg: null, error: 'Pautan terlalu panjang untuk dijana sebagai kod QR.' }`.
   - Update SVG `aria-label` to `"Kod QR Lokasi Majlis"`.
   - Remove unused exported `QrMatrix` debug fields if unreferenced externally while keeping `encodeQrMatrix` / `generateQrSvg` parity with `public/print/qr.js`.

### Documentation References
- Phase 0 §2.1–2.2 Tailwind v4.3.5 verified skeleton and WCAG 2.1 contrast table (`src/index.css:1-199`, `src/lib/qr.ts:126-503`).

### Verification Checklist
- `Select-String` finds `0` occurrences of `text-transform`, `uppercase`, or `lowercase` across `index.html` and `src/`.
- `Select-String` confirms all custom classes in `src/index.css` sit inside `@theme`, `@utility`, `@layer base`, or `@layer components`.
- QR parity check against `public/print/qr.js` matches byte-for-byte (save updated `aria-label` if intentionally changed — verify matrix/path `<path d="...">` identical).
- `generateQrSvgSafe('https://example.com/' + 'a'.repeat(400))` returns `{ svg: null, error: 'Pautan terlalu panjang untuk dijana sebagai kod QR.' }` without throwing.

### Anti-Pattern Guards
- Never style `#FAF9F7` card interiors with dark-mode backgrounds; never place `#6D1D46` or `#3D4A26` text directly on `#1E1A1D`.
- Never leave bare `focus:outline-none` on interactive controls without replacing it with `focus-ring`.

---

## Phase 3: Demand-Driven Stationery Stage, Guest-Paced Playback & Race-Free Audio

> **How this serves the primary goal:** Gives guests full control to pause, scrub, or jump chapters with zero GPU burn when idle, instant visual loading feedback, reduced-motion respect, and predictable music playback.

### What to Implement
1. **Update `src/types/stage.ts`:**
   - Point `SCENE_ASSETS` to `/assets/scene-0-envelope.webp` through `/assets/scene-5-closing.webp`.
   - Define `SCENE_CHAPTERS` in natural Malay (`Sampul`, `Kulit Hadapan`, `Tuan Rumah`, `Pengantin`, `Maklumat & QR`, `Doa Penutup`) with start times `[0, 6, 14, 22, 30, 38]`, dissolve windows (`5–6s`, `13–14s`, `21–22s`, `29–30s`, `37–38s`), and export keyframe times `[3.5, 11.0, 19.0, 27.0, 35.0, 43.0]`.
2. **Create `src/hooks/usePrefersReducedMotion.ts` & `src/hooks/useStageTimeline.ts`:**
   - `usePrefersReducedMotion()` subscribes to `window.matchMedia('(prefers-reduced-motion: reduce)')`.
   - `useStageTimeline()` replaces `useMasterTimeline.ts` using a lean `requestAnimationFrame` clock advancing ONLY while `isPlaying && !isPausedByDrawer && !isDocumentHidden && !reducedMotion`:
     - Under `prefers-reduced-motion: reduce`, initialize paused at `t = 0` (or selected chapter) with instant chapter switching (`goToScene(index)`) so zero text is ever hidden behind fades.
     - Update a progress fill ref and slider `aria-valuenow` / `aria-valuetext` via DOM attributes once per integer second (zero 60fps React re-renders).
     - Expose `{ currentTime, activeScene, nextScene, dissolveProgress, isPlaying, isCompleted, play, pause, togglePlay, seek, goToScene, replay }`.
3. **Create `src/components/StationeryStage.tsx`:**
   - Renders active and incoming `1080×1920` WebP `<img decoding="async" />` (`fetchpriority="high"` on Scene 0; preloads ONLY `scene-(activeScene + 1)` silently in background during active playback — never all 6 on mount).
   - Displays an ivory cotton-paper loading placeholder (`role="status"` `"Memuatkan kad jemputan..."`) while the active image has not yet fired `onLoad`.
   - Applies smooth CSS watercolor cross-fade (`opacity` + soft cotton-mask transition) and subtle Ken Burns scale/sheen (disabled when paused, `isExportMode`, or `reducedMotion`).
   - Renders a lightweight 2D `<canvas>` gold-dust shimmer (`~32` particles) whose `requestAnimationFrame` loop pauses immediately whenever `!isPlaying || isPausedByDrawer || isDocumentHidden || reducedMotion || isExportMode`.
4. **Create `src/components/PlaybackControls.tsx` (replacing `ProgressScrubber.tsx`) & Update `AudioToggle.tsx`:**
   - Frosted top control strip (`z-30`) containing:
     - Play/Pause button (`min-h-[44px] min-w-[44px]`, `focus-ring`, `aria-label="Jeda animasi"` / `"Mainkan animasi"`).
     - Interactive slider (`role="slider"`, `tabIndex={0}`, `aria-orientation="horizontal"`, `aria-valuemin={0}`, `aria-valuemax={45}`, `aria-valuenow`, `aria-valuetext="X saat daripada 45 saat, Adegan ..."`, `min-h-[44px]` hit target with visible `#948F87` track + `#6D1D46` fill + 6 clickable/visual chapter markers, full keyboard `ArrowLeft/Right/Up/Down`, `PageUp/PageDown`, `Home/End`).
     - Compact chapter stepper / current Malay chapter label (`Sampul`..`Doa Penutup`) allowing instant Prev/Next jumps (`min-h-[44px]` buttons or quick pill).
     - `AudioToggle` (`min-h-[44px] min-w-[44px]`, `focus-ring`, dynamic `aria-label`, no conflicting `aria-pressed`).
5. **Rewrite `src/hooks/useBackgroundAudio.ts`:**
   - Set `audio.preload = 'none'` (`0 B` transferred on initial load!).
   - Remove the window-level `pointerdown`/`touchstart` auto-play listener completely (eliminating the first-tap mute race).
   - Start playback cleanly inside `toggleMute()` when the user taps `AudioToggle`; call `audio.pause()` when muted; expose `hasError` cleanly if playback fails.
6. **Create `src/components/ErrorBoundary.tsx`:**
   - Wrap `<App />` in `src/main.tsx` with a warm `#FAF9F7` / `#6D1D46` fallback screen (`"Maaf, paparan menghadapi masalah teknikal."`) and a `44px`-tall `"Muat Semula Halaman"` reload button.

### Documentation References
- Phase 0 WAI-ARIA Slider & Button patterns (`src/components/ProgressScrubber.tsx:25-58`, `src/hooks/useBackgroundAudio.ts:1-113`).

### Verification Checklist
- Network panel on initial `/` load downloads ONLY `scene-0-envelope.webp` (`~82 KB`) and `0 B` of `wedding-bgm.mp3`.
- Clicking Play/Pause pauses both CSS motion and 2D dust RAF loop.
- Clicking `AudioToggle` once fetches `/audio/wedding-bgm.mp3?v=3` and plays immediately without muting itself; clicking again pauses audio.
- `prefers-reduced-motion: reduce` disables Ken Burns, sheen, watercolor fade, and dust particles while showing Scene 0 readable immediately.
- `ArrowRight`, `PageUp`, `Home`, `End` on slider update `aria-valuenow` and `aria-valuetext`.

### Anti-Pattern Guards
- Never reintroduce `preload="auto"` on MP3 or eager preloading of all 6 scenes.
- Never keep RAF running while paused, hidden, or under reduced motion.
- Never mount both `aria-pressed` and dynamic `aria-label` on `AudioToggle`.

---

## Phase 4: Accessible Overlays, 320px BottomDock & Full-State Drawers

> **How this serves the primary goal:** Ensures every guest task works cleanly by touch or keyboard from 320px phones to desktop with zero truncation, zero duplicated ephemeral buttons, and consistent Bahasa Melayu copy.

### What to Implement
1. **Refactor `src/components/SceneOverlays.tsx`:**
   - Render semantic `<h1>` (`Walimatul Urus · Alya & Ieman`) on `/` so drawer `<h2>` never skips level 1.
   - Drive scene visibility and element transitions cleanly from `activeScene`, `currentTime`, and `reducedMotion` (when `reducedMotion` is true, active scene elements render at full opacity immediately without scroll/time hiding).
   - Use the capped 8-step type scale (`text-micro`..`text-hero`, `font-script`, `text-olive`, `text-charcoal`, `text-plum`).
   - Center Scene 4 symmetrically (`px-6`, removing `pl-9 pr-5`); display `"Imbas Lokasi Majlis"` under the guarded QR (`generateQrSvgSafe`); remove the ephemeral `5.5s` `"Buka Google Maps"` button from Scene 4 (eliminating duplication with the persistent `Lokasi` dock drawer — keep an accessible `"Buka Butiran Lokasi"` or rely cleanly on the always-visible `Lokasi` tab below!).
   - Upgrade Scene 5 `"Main Semula"` button to `min-h-[44px] px-5` with `focus-ring`.
   - Apply `hidden` (or `inert` + `aria-hidden="true"`) on all inactive `<section data-scene="...">` layers so hidden buttons are never keyboard-reachable.
2. **Refactor `src/components/BottomDock.tsx`:**
   - Apply exact Phase 0 320px layout: `px-1`, `grid-cols-5 gap-2`, `min-h-[44px]`, `px-0.5`, `text-micro`, `focus-ring`.
   - Use short natural Malay labels: `Lokasi`, `Jadual`, `RSVP`, `Hadiah`, `Hubungi` (zero truncation at `320px`).
   - Wire `id={`dock-tab-${id}`}`, `aria-haspopup="dialog"`, `aria-expanded={isActive}`, `aria-controls={isActive ? 'dock-drawer-panel' : undefined}`, and forward element refs for focus restoration.
3. **Refactor `src/components/DockDrawers.tsx` & `src/pages/InvitationPage.tsx`:**
   - In `InvitationPage.tsx`: add skip-link (`"Langkau ke menu utama"` targeting `#bottom-dock-nav`) as first focusable element; auto-pause timeline when `activeTab !== null`; apply React 19 `inert={Boolean(activeTab)}` on stage and top playback controls; use `bg-studio-bg` for the desktop frame.
   - In `DockDrawers.tsx`:
     - Implement full WAI-ARIA Dialog APG: `id="dock-drawer-panel"`, `role="dialog"`, `aria-modal="true"`, `aria-labelledby="dock-drawer-title"`, `tabIndex={-1}`, `Escape` key handler, `Tab`/`Shift+Tab` focus trap, initial focus move on open, focus restore to triggering dock button on close, and `mb-[calc(var(--dock-height)+env(safe-area-inset-bottom))]`.
     - Standardize ALL controls to `min-h-[44px]` and `gap-2` (`>=8px`): `Tutup panel` (`44×44px`), `Google Maps` & `Waze` links, `Nama Tetamu` input (`htmlFor`/`id`, `border-ui-border`, `placeholder:text-placeholder`), `Hadir`/`Tidak Hadir` (`aria-pressed`), Pax `1`–`5` (`grid-cols-5 gap-2 min-h-[44px]`, `aria-pressed`), `Ucapan Ringkas` (`htmlFor`/`id`), dynamic RSVP recipients mapped from ALL `config.contacts` (removing hardcoded phone filter!), `Hantar RSVP melalui WhatsApp` (with explicit external-link icon + `aria-label` noting new tab/WhatsApp), `Salin Nombor Akaun` with legacy `execCommand` fallback + persistent `role="status" aria-live="polite"` + `role="alert"` error message, and `WhatsApp`/`Panggil` links.
     - Place a styled fallback card (`bg-card-bg` with venue address & direct Maps cue) directly behind the `Lokasi` Google Maps `<iframe>` (`title={`Peta Lokasi ${config.event.venueName}`}`) so blocked/slow embeds never show a solid black box.
     - Add friendly empty-state fallbacks when `schedule`, `wishlist`, or `contacts` arrays are empty, and remove English parentheticals/jargon (`"Wishlist"`, `"Pax"`, `"Scan"`, `"via"`).

### Documentation References
- Phase 0 §2.3–2.4 Dialog APG, `inert`, and 320px dock math (`src/components/BottomDock.tsx:10-49`, `src/components/DockDrawers.tsx:78-420`, `src/pages/InvitationPage.tsx:43-82`).

### Verification Checklist
- Every interactive control on `/` measures `>=44px` tall with `>=8px` neighbor gaps at `320×568` and `390×844`.
- Zero truncation on `BottomDock` labels at `320px`.
- Opening any drawer pauses timeline playback; `Escape` closes drawer and returns focus to trigger button; `Tab` stays inside dialog.
- All copy across `/` is 100% consistent natural Bahasa Melayu with zero hardcoded contact exclusions.

### Anti-Pattern Guards
- Never hardcode recipient phone numbers in `DockDrawers.tsx`.
- Never conditionally mount live region (`role="status"` / `role="alert"`) wrapper elements.
- Never omit `inert` or focus trapping when `role="dialog"` `aria-modal="true"` is open.

---

## Phase 5: Lightweight `/admin` Export Studio Redesign

> **How this serves the primary goal:** Gives hosts a fast, keyboard-accessible, honest 1080×1920 image and 6-page PDF studio with zero WebGL failures and zero unused jsPDF chunk bloat.

### What to Implement
1. **Rewrite `src/lib/exporter.ts`:**
   - Remove WebGL canvas dependency completely: add `captureSceneComposite(sceneSrc: string, overlayEl: HTMLElement, format: ExportImageFormat, fontEmbedCSS?: string): Promise<string>`:
     - Loads `sceneSrc` (`HTMLImageElement`, same-origin `/assets/scene-*.webp`), draws onto an offscreen `1080×1920` `#FAF9F7` canvas using exact `object-fit: cover` math.
     - Calls `toCanvas(overlayEl, { width: 360, height: 640, pixelRatio: 3, backgroundColor: 'transparent', cacheBust: false, fontEmbedCSS })` and draws onto the `1080×1920` canvas.
   - Export `prepareFontEmbedCss(overlayEl: HTMLElement)` calling `getFontEmbedCSS(overlayEl)` once before batch loops.
   - Remove unused `CapturedFrame` fields (`id`, `label`) and duplicate `waitForRenderSettle` waits; use plain Malay error `"Pelayar tidak menyokong penjanaan imej."`.
   - Label & format PDF options accurately: `9:16 Digital (108×192mm)` full-bleed and `A6 Cetak (105×148mm · bingkai gading)` centered cleanly without hidden distortion.
2. **Refactor `src/pages/AdminStudio.tsx`:**
   - Set `document.title = 'Studio Eksport Admin · Alya & Ieman'` while mounted.
   - Add skip-link, semantic `<main>` on PIN gate, and semantic `<h1>` on BOTH PIN gate and unlocked studio header; apply `text-studio-caption` to the stage caption sitting directly on `--studio-bg` (`9.17:1` in dark mode).
   - Add honest PIN gate caption (`"Kod PIN untuk akses pantas pelayar sahaja"`), `role="alert"` inline PIN error linked via `aria-describedby`, and `"Kunci Semula"` button in the unlocked header clearing `sessionStorage`.
   - Implement WAI-ARIA Tabs on the 6 Malay scene tabs (`0. Sampul`..`5. Doa Penutup`): roving `tabIndex`, `ArrowLeft`/`ArrowRight`/`Home`/`End`, `aria-controls="admin-stage-panel"`, `role="tabpanel"` on the `360×640` stage, `min-h-[44px]`, and `gap-2` (`>=8px`).
   - Upgrade ALL buttons, format toggles (`aria-pressed`), links (`Kad Digital`, `Kad Fizikal A6` consistently), and `#qr-override-url` to `min-h-[44px]`, `gap-2`, `focus-ring`, `border-ui-border`, `placeholder:text-placeholder`, and `disabled:opacity-50 disabled:cursor-not-allowed` (disabling toggles and QR inputs too while `busyLabel` is active).
   - Fix QR file upload keyboard accessibility: single `<label htmlFor="qr-override-file" className="... has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-plum">` wrapping `<input id="qr-override-file" type="file" className="sr-only" ... />`, switch `activeKeyframeIdx` to `4` on image upload (matching URL override), add `FileReader.onerror` handling, validate QR URL via `generateQrSvgSafe`, and display errors in a dedicated persistent `role="alert"` container separate from `role="status"` progress/success messages.

### Documentation References
- Phase 0 §2.1–2.3 `jspdf` v4.2.1, `html-to-image` `getFontEmbedCSS`/`toCanvas`, WAI-ARIA Tabs & `sr-only` file upload patterns (`src/lib/exporter.ts:1-114`, `src/pages/AdminStudio.tsx:1-505`).

### Verification Checklist
- `npm run build` emits `0` `html2canvas`, `purify`, or `canvg` chunks in `dist/assets/`.
- `/admin` PIN gate, scene tabs, PNG/JPEG toggles, PDF toggles, URL input, and QR file upload are 100% keyboard reachable (`min-h-[44px]`, `>=8px` gaps).
- Long QR override URL renders Malay inline `role="alert"` message without crashing.
- Exported `1080×1920` PNG and 6-page PDF render with crisp Google Fonts and WebP artwork.

### Anti-Pattern Guards
- Never import `exporter.ts` outside lazy `AdminStudio`.
- Never use `display: none` (`hidden`) on `<input type="file">`.
- Never omit `pixelRatio: 3` or pass `skipFonts: true` to `toCanvas`.

---

## Phase 6: Verification & Live Cutover Gate

> **How this serves the primary goal:** Proves mathematically and in a live Chromium browser that every audit failure is resolved before deploying to `majlisalya.iemanalya.com`.

### Automated Verification
1. **Zero-Uppercase & Reduced-Motion Checks:**
   - `Select-String` across `index.html` and `src/` for `text-transform|\b(uppercase|lowercase)\b` → `0` matches.
   - `Select-String` across `src/` for `prefers-reduced-motion` → `>=2` matches (CSS `@layer components` + `usePrefersReducedMotion.ts`).
2. **Typecheck, Build & Asset Budget:**
   - `npx tsc --noEmit` and `npm run build` exit `0`.
   - Inspect `dist/assets/`:
     - Initial `/` JS chunk(s) `< 110 KB` gzip (`< 300 KB` raw).
     - `0` Three.js, R3F, Drei, Postprocessing, or GSAP chunks.
     - `0` `html2canvas`, `purify`, or `canvg` chunks.
     - Total 6 WebP scene assets `<= 1.0 MB` (`scene-0-envelope.webp <= 120 KB`).
     - `dist/_redirects`, `dist/wedding.config.json`, `dist/audio/wedding-bgm.mp3`, and `dist/print/index.html` present.
3. **QR Engine Parity:**
   - Node parity test confirms `src/lib/qr.ts` `<path d="...">` matches `public/print/qr.js` byte-for-byte for `https://maps.app.goo.gl/aXYJXKk8gvvWNszP7`, and `generateQrSvgSafe` handles oversized inputs cleanly.

### Live Browser Verification (Local Preview + Post-Deploy `majlisalya.iemanalya.com`)
1. **Multi-Viewport & Payload Audit (`320×568`, `390×844`, `1280×800`, `1440×900`):**
   - `0` console errors, `0` failed requests, `0` horizontal overflow.
   - Initial `/` load transfers `< 1.0 MB` first-party bytes (only `scene-0-envelope.webp` + initial JS/CSS/config; `0 B` MP3 until `AudioToggle` click).
   - Every interactive control measures `>=44px` height and `>=8px` gap; zero dock text truncation at `320px`.
2. **Keyboard, Motion & Dark Chrome Audit:**
   - Tab order reaches skip-link first with visible `focus-ring`.
   - `ArrowRight`, `Home`, `End` scrub timeline; Play/Pause toggles animation and dust canvas.
   - Opening a dock drawer pauses playback, traps Tab focus, closes on `Escape`, and restores focus to the trigger tab.
   - Emulated `prefers-reduced-motion: reduce` stops all motion immediately while keeping all scenes accessible via chapters.
   - Emulated `prefers-color-scheme: dark` renders `#1E1A1D` outer studio backdrop cleanly with `>=9:1` `/admin` caption contrast.
3. **`/admin` & `/print/` E2E:**
   - Unlock `/admin` with `037172`, navigate Malay tabs with `ArrowRight`/`End`, upload or override QR via keyboard, verify long-URL inline alert, export and visually inspect `1080×1920` PNG + 6-page PDF, lock again via `"Kunci Semula"`, and confirm `/print/` still renders intact.

### Cutover Criteria
- Present local `git diff --stat` and verified bundle/browser metrics to user BEFORE `git push origin main` (per user workflow rule).
- After user confirms push/deploy to Cloudflare Pages (`kad-kahwin`), verify live HTTP 200 on `https://majlisalya.iemanalya.com`, `https://majlisalya.iemanalya.com/admin`, and `https://majlisalya.iemanalya.com/print/`, with `< 1.0 MB` initial `/` load and `0` console errors.
