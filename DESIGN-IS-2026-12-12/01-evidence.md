# Consolidated Evidence (`DESIGN-IS-2026-12-12`)

## 1. Structural Evidence
Sources: `src/App.tsx:1-33`, `src/pages/InvitationPage.tsx:1-84`, `src/pages/AdminStudio.tsx:1-505`, `src/components/*`, `src/hooks/*`, `src/lib/*`, `src/types/*`.

- **Interactive-Element Counts:**
  - Route `/` (guest invitation): **33 total** unique interactive elements (9 on base stage + 2 shared drawer chrome + 22 across 5 drawers; **23 max mounted simultaneously** when RSVP drawer is open with `Hadir`).
    - Base stage (9): `ProgressScrubber` `role="slider"` (`src/components/ProgressScrubber.tsx:25-49`), `AudioToggle` button (`src/components/AudioToggle.tsx:16-35`), Scene 4 `Buka Google Maps` link (`src/components/SceneOverlays.tsx:268-276`), Scene 5 `Main Semula` button (`src/components/SceneOverlays.tsx:323-330`), and 5 `BottomDock` tab buttons (`src/components/BottomDock.tsx:10-20, 29-47`).
    - `DockDrawers` chrome (2): backdrop `div[onClick]` (`src/components/DockDrawers.tsx:78-81`), close button `Tutup panel` (`src/components/DockDrawers.tsx:99-106`).
    - Drawer contents (22): `lokasi` (3: Google Maps iframe, Google Maps link, Waze link), `aturcara` (0), `rsvp` (12 when `Hadir`, 7 when `Tidak Hadir`), `salamkaut` (1: Copy button), `hubungi` (6: 3 contacts × WhatsApp + Tel).
  - Route `/admin`: **21–22 total** (4 on PIN gate `src/pages/AdminStudio.tsx:196-261`; 17 default / 18 with conditional `Set Semula` button on unlocked studio `src/pages/AdminStudio.tsx:263-504`).
- **Max Component & DOM Nesting Depth:**
  - Custom React component tree max depth: **4** (`App` -> `InvitationPage`/`AdminStudio` -> `StageCanvas` -> `StationeryPlane`/`CameraRig`/`DustParticles`). **7** including R3F/Suspense/EffectComposer (`src/components/StageCanvas.tsx:28-52`).
  - HTML/SVG DOM max depth inside `#root`: **8–10** on base stage (`SceneOverlays.tsx:50, 211, 218-224` + QR SVG `path`), **10–11** with `DockDrawers` open (`DockDrawers.tsx:78, 82, 110, 386-406`).
- **Repeated Patterns:**
  - Repeated interactive affordances on `/`: **3** — Google Maps `locationUrl` in Scene 4 CTA (`SceneOverlays.tsx:268-276`) & `lokasi` drawer (`DockDrawers.tsx:137-145`); scannable QR SVG independently generated in Scene 4 (`SceneOverlays.tsx:36-45, 219-231`) & `lokasi` drawer (`DockDrawers.tsx:39-48, 158-170`); family contacts across Scene 4 static list (`SceneOverlays.tsx:250-264`), `hubungi` drawer (`DockDrawers.tsx:385-419`), & `rsvp` recipient filter (`DockDrawers.tsx:52-54, 293-313`).
  - Repeated content blocks: **4** (venue name/address ×2, Quranic verse ×2, date/time ×5, couple short names ×4).
  - Config drift & duplicate calls: `public/wedding.config.json:64-85` defines 4 wishlist items whereas `FALLBACK_CONFIG` (`src/hooks/useWeddingConfig.ts:67-78`) defines 2; `captureKeyframe` (`AdminStudio.tsx:126`) and `captureCompositeFrame` (`exporter.ts:32`) both await `waitForRenderSettle()`.
- **Dead / Unused Code Surface:**
  - Unused hook options/props: `onCompleteChange` (`useMasterTimeline.ts:11,62,122,126,233,257`), `DustParticles.count` (`DustParticles.tsx:59`).
  - Unused state/fields: `useWeddingConfig.loaded` (`useWeddingConfig.ts:84-112`), `StageMotionState.cameraX` & `cameraY` (`stage.ts:30-31`, never mutated).
  - Uncalled returned methods: `pause`, `play`, `getTime` from `useMasterTimeline` (`useMasterTimeline.ts:262-274`).
  - Unread struct properties: `CapturedFrame.id`/`label` (`exporter.ts:8-9`), `QrMatrix.version`/`ecc`/`mask` (`qr.ts:18-21`).
  - Unused CSS custom property: `--olive: #3D4A26` (`src/index.css:5`, components inline `#3D4A26`).
- **Playback Architecture Facts:**
  - No pause/play control exists on `/`. Opening a `BottomDock` drawer does NOT pause the 45s timeline (`InvitationPage.tsx:39-41`).
  - Guests cannot jump to labeled scenes (`SCENE_KEYFRAMES` is only imported in `AdminStudio.tsx:15`); `ProgressScrubber` (`ProgressScrubber.tsx:48-56`) is a blind `3px` visual bar inside a `16px` hit target.
  - Scene 4 `Buka Google Maps` is visible only ~5.5s (`t=31.3s` to `t=36.8s`, `useMasterTimeline.ts:203,207`).

## 2. Visual & Live Runtime Measurements
Sources: Live inspection of `https://majlisalya.iemanalya.com` and `https://majlisalya.iemanalya.com/admin` at `320×568`, `390×844`, `1280×800`, `1440×900`, plus `dist/assets/index-DMfrlPWo.css`.

- **Horizontal Overflow & Console Health:**
  - `0` horizontal overflow at `320×568`, `390×844`, `1280×800`, and `1440×900` (including `/admin` unlocked at `390×844` where `360px` preview fits with `7.5px` margins).
  - `0` console errors and `0` failed network requests across `/` and `/admin`.
- **Observed Type, Color & Spacing Inventory (`assets/index-DMfrlPWo.css`):**
  - **24 distinct px font sizes:** `9.5px`, `9.8px`, `10px`, `10.5px`, `11px`, `11.5px`, `12px`, `12.2px`, `12.5px`, `14px`, `14.5px`, `15px`, `15.5px`, `16px`, `16.5px`, `17px`, `18px`, `19px`, `20px`, `22px`, `33px`, `38px`, `44px`, `52px`.
  - **38 hex/alpha color values** declared across tokens, borders, shadows, and opacity modifiers.
  - Spacing values span `0, 2px..32px` (4px scale) plus fixed `62px`, `12px 13px`, `11px`, `10px`, `7px 0`, `5px`.
- **Tap-Target & Gap Audit (Flagged <44px height or <8px gap):**
  - `ProgressScrubber`: `16px` tall (`390×16` / `320×16` / `430×16`) — **FAIL (<44px)**
  - `AudioToggle`: `52 × 28px` — **FAIL (<44px)**
  - `BottomDock` 5 tabs: `42.5px` tall with `4px` horizontal gap — **FAIL (<44px height, <8px gap)**. At `320×568`, `"Salam Kaut"` truncates with ellipsis to **`"Salam K..."`**.
  - Scene 4 `Buka Google Maps` & Scene 5 `Main Semula`: `33.25px` tall — **FAIL (<44px)**
  - `DockDrawers` close button `Tutup panel`: `32 × 32px` — **FAIL (<44px)**
  - `Lokasi` drawer `Google Maps` & `Waze` buttons: `160 × 39.25px` (`8px` gap) — **FAIL (<44px)**
  - `RSVP` drawer controls: `Nama Tetamu` (`36.75px`), `Hadir`/`Tidak Hadir` (`35.25px`), `Pax 1..5` (`32px` tall, `6px` gap — **FAIL height & gap**), Recipient buttons (`34.5px`), `Hantar RSVP via WhatsApp` (`38px`). Only `Ucapan Ringkas` textarea (`54px`) passes >=44px.
  - `/admin` PIN gate: PIN input (`43px`), submit button (`38px`), `Kad Digital` / `Kad Fizikal A6` links (`16.5px`) — **FAIL (<44px)**
  - `/admin` unlocked: 6 scene tabs (`28.5px` tall, `2px` gap), `Kad Digital`/`A6 Print` links (`30.5px`), `PNG`/`JPEG` toggles (`23.75px` tall, `0px` gap), `Muat Turun Scene` / `Muat Turun Semua` (`39.25px` / `37.25px`), PDF format buttons (`34.5px` desktop; `51px` wrapped at `390px`), `Jana & Muat Turun PDF` (`38px`), QR URL input (`35.25px`) — **FAIL (<44px / <8px gap)**.
- **Layout Observations:**
  - Scene 4 info card at `320×568` renders inside `pl-9 pr-5` (`SceneOverlays.tsx:214`), producing asymmetric margins (`x=36..300`: `36px` left vs `20px` right).
  - Scene 3 full names (`"Alya Athirah Binti Aziz"` at `242.5px` wide, `"Ieman Ihsan Bin Alwi"` at `234.88px` wide) fit cleanly inside `320px`.
  - In `Lokasi` drawer screenshot (`step_9_shot_2_lokasi_drawer_390.png`), the Google Maps `<iframe>` renders as a solid dark rectangle when embed tiles do not paint or are blocked.

## 3. Copy & Honesty Evidence
Sources: `index.html:1-51`, `public/wedding.config.json:1-89`, `src/components/SceneOverlays.tsx`, `src/components/DockDrawers.tsx`, `src/pages/AdminStudio.tsx`, `src/hooks/useBackgroundAudio.ts`, `src/lib/exporter.ts`, `src/lib/qr.ts`.

- **Casing & Inflations & Dark Patterns:**
  - **0** CSS `text-transform`, `uppercase`, or `lowercase` rules across `index.html` and `src/`.
  - **0** marketing inflations or dark patterns (neutral RSVP options `"Hadir"` / `"Tidak Hadir"`, explicit WhatsApp button `"Hantar RSVP via WhatsApp"`, explicit browser-memory note on admin QR upload).
- **Mixed Language, Jargon & Inconsistencies:**
  - English/Malay mixing on `/`: `"Scan Lokasi Majlis"` (`SceneOverlays.tsx:230`, vs `"Imbas"` at `DockDrawers.tsx:167`), `"QR Code Lokasi Majlis"` (`SceneOverlays.tsx:222`, `qr.ts:492`), `"Wishlist"` (`DockDrawers.tsx:27, 361`), `"Pax"` (`DockDrawers.tsx:259`), `"via"` (`DockDrawers.tsx:322`), English color swatch names `"Plum"`, `"Olive"`, `"Ivory"`, `"Stone"` (`wedding.config.json:48-51`), English loanwords (`"stoneware neutral"`, `"Saiz Queen"`, `"Material kapas"`), `"am"`/`"pm"`, non-standard `"baraqah"` (`wedding.config.json:31`).
  - English/Malay & developer jargon on `/admin`: scene tabs `"0. Envelope"`..`"5. Closing Doa"` inside Malay tablist `"Pilih adegan kad"` (`AdminStudio.tsx:279, 298`); `"A6 Print"` (`AdminStudio.tsx:317`) vs `"Kad Fizikal A6"` (`AdminStudio.tsx:255`); `"9:16 Digital E-Card"` (`AdminStudio.tsx:412`) omitting `(108×192mm)`; internal filename `"wedding.config.json"` (`AdminStudio.tsx:114`); developer errors `"Kanvas WebGL belum bersedia."` (`AdminStudio.tsx:121`), `"2D canvas context unavailable"` (`exporter.ts:43`), `"Input too long for QR versions 1..10"` (`qr.ts:142`).
- **Label-to-Behavior Mismatches:**
  - `AudioToggle` shows `VolumeX` (`"Mainkan muzik latar"`) before autoplay resolves or on `NotAllowedError`, while `useBackgroundAudio.ts:75-79` attaches global `pointerdown`/`touchstart` listeners that start audio on first tap anywhere — clicking `AudioToggle` itself triggers `pointerdown` (`play()`) followed by `click` (`mute()`), muting the audio the user clicked to play (`useBackgroundAudio.ts:94-110`).
  - `"A6 Cetak (105×148mm)"` (`AdminStudio.tsx:423`) outputs 9:16 frames pillarboxed to `83.25mm` width with `10.875mm` left/right `#FAF9F7` margins (`exporter.ts:106-108`) without stating pillarboxing.
  - Admin QR URL input auto-switches preview to Scene 4 (`AdminStudio.tsx:472`), whereas QR file upload (`AdminStudio.tsx:98-109`) leaves the user on whichever scene is active.
  - Admin PIN lock (`AdminStudio.tsx:205, 222`) compares against plaintext `"037172"` shipped in `public/wedding.config.json:87` and `src/hooks/useWeddingConfig.ts:80`.
  - `/admin` retains guest invitation `document.title` (`"Walimatul Urus · Alya & Ieman"`, `index.html:7`).
  - `DockDrawers.tsx:52-54` filters RSVP recipients to `'60146945188'` and `'60104330520'`, ignoring the 3rd contact (`Anis`) in `wedding.config.json:57`; empty guest name silently defaults to `"Tetamu Jemputan"` (`DockDrawers.tsx:57`); clipboard failure fails silently (`DockDrawers.tsx:72-74`).
  - Scene 2 displays a blank solid plum `.guest-pill` (`SceneOverlays.tsx:156-160`) with no dynamic guest name support.

## 4. Weight & Friction Evidence
Sources: `dist/index.html`, `dist/assets/*`, `dist/audio/*`, live network trace (`23` requests), `src/components/StageCanvas.tsx`, `src/shaders/stationeryShader.ts`, `src/components/DustParticles.tsx`.

- **Bundle & Asset Payload on `/`:**
  - Initial JS on `/`: **1,402,313 B raw** (**407,268 B gzip**): `index-KEnKK3Nt.js` (`57,531 B` / `19,094 B` gzip) + `three-vendor-j_HGHPDu.js` (`1,273,887 B` / `360,221 B` gzip) + `gsap-DdEiTQuA.js` (`70,895 B` / `27,953 B` gzip).
  - Lazy `/admin` JS delta: **419,291 B raw** (**138,786 B gzip**): `AdminStudio-CNfamk9D.js` (`15,808 B`) + `export-vendor-CAhY20SD.js` (`403,483 B`), plus **394,352 B raw** (`114,095 B gzip`) of unused emitted optional jsPDF dynamic chunks (`index.es`, `html2canvas.esm`, `purify.es`).
  - 6 Scene JPEGs loaded eagerly at mount (`useTexture([...SCENE_ASSETS])`, `StationeryPlane.tsx:14`): **9,669,669 B** (`9.67 MB`).
  - Background MP3 preloaded eagerly (`audio.preload = 'auto'`, `useBackgroundAudio.ts:21`): **6,304,752 B** (`6.30 MB`).
  - CSS + HTML + JSON: `33,671 B` raw.
  - **Grand total first-party payload on `/`:** **17,410,405 B raw** (**16,190,356 B gzip**) across **23 initial network requests** (plus 6 `.woff2` Google Font files from `fonts.gstatic.com` and Cloudflare Insights beacon).
- **Idle Animations & Motion Hygiene:**
  - **7 active animation systems** run on `/`: unconditional `frameloop="always"` WebGL + Bloom (`StageCanvas.tsx:28-54`), vertex breeze (`stationeryShader.ts:19-30`), satin ribbon sheen (`stationeryShader.ts:91-97`), wax shimmer (`stationeryShader.ts:100-108`), 72 floating dust particles (`DustParticles.tsx:59`), 45s GSAP timeline (`useMasterTimeline.ts:113-226`), equalizer CSS pulse (`index.css:169-189`), plus camera pointer/gyro damping (`CameraRig.tsx:18-46`).
  - **`prefers-reduced-motion`:** **0 matches** across `index.html`, `src/`, and compiled CSS.
  - **Dark mode:** **0 matches** (fixed light `#FAF9F7` / `#EAE7E2` stationery).
  - **Initial notifications/badges/modals:** **0**.

## 5. Accessibility & States Evidence
- **WCAG 2.1 Contrast Ratios:**
  - All 25 text-on-background pairs pass WCAG AA (`4.67:1` `#6B655E` on `#EAE7E2` up to `14.16:1` `#2B2B2B` on `#FFFFFF`). *(Caveat: overlay text renders over textured cotton/floral areas of `scene-0..5.jpeg`, not flat `#FAF9F7`.)*
  - Default Tailwind v4 placeholder text fails WCAG AA normal (`2.96:1` on `#FAF9F7`, `3.00:1` on `#FFFFFF`).
  - Non-text UI boundaries fail WCAG 1.4.11 (`3.0:1`): `#D4CFC7` borders (`1.47:1` on `#FAF9F7`, `1.55:1` on `#FFFFFF`) and `#6D1D46/15` progress scrubber track (`1.31:1` on `#FAF9F7`).
- **Keyboard, Focus & Landmarks:**
  - **0 skip-links** on `/` or `/admin`.
  - **0 `<h1>`** on `/` and unlocked `/admin` (drawer `<h2>` and admin panel `<h2>` skip `h1`).
  - **0 `focus-visible`** CSS rules; text inputs apply `focus:outline-none`.
  - `ProgressScrubber` (`role="slider"`) has `tabIndex={0}` but **no `onKeyDown`** and **no `aria-valuenow`**.
  - `DockDrawers` (`role="dialog"`, `aria-modal="true"`) has **no Escape handler**, **no focus trap**, and **no focus restoration**; RSVP labels lack `htmlFor`/`id`; toggle pills lack `aria-pressed`.
  - Scene 4/5 CTAs are time-gated behind GSAP `visibility:hidden`, and briefly focusable while invisible before `stageReady` mounts.
  - `/admin` QR file `<input type="file" className="hidden" />` (`display:none`) inside a non-focusable `<label>` (`AdminStudio.tsx:483-492`) is **unreachable via keyboard**.
  - `/admin` header `role="tablist"` lacks `ArrowLeft`/`ArrowRight` roving tab navigation.
- **States Checklist:**
  - **Empty:** Fallback config & default `"Tetamu Jemputan"` present; empty `schedule`/`wishlist`/`contacts` arrays unhandled (`DockDrawers.tsx:180,363,387`).
  - **Loading:** `<Suspense fallback={null}>` leaves WebGL canvas blank while `9.67 MB` textures download (`StageCanvas.tsx:43`); `loaded` flag unused (`App.tsx:14`); `/admin` `busyLabel` lacks `role="status"`/`aria-live`.
  - **Error:** No `ErrorBoundary`, no `webglcontextlost` handler, unguarded `generateQrSvg` throws unhandled error if URL exceeds QR v10 byte capacity (`qr.ts:141-143`), silent clipboard failure (`DockDrawers.tsx:72-74`), missing `FileReader.onerror` (`AdminStudio.tsx:101-108`), `pinError` & `statusMessage` lack `role="alert"`/`aria-live`.
  - **Success:** Copy feedback (`copiedAcc`) and admin `statusMessage` lack `aria-live`; RSVP link has no in-app confirmation.
  - **Focus / Disabled:** Scene tabs disabled during export lack `disabled:opacity-*`; export buttons keep `cursor-pointer` when disabled; format toggles remain enabled during export.

## 6. Known Gaps
- `page.evaluate()` is disabled in the browser sandbox, so `document.fonts`, `performance.getEntriesByType()`, and per-pixel rendered contrast over JPEG artwork were not queried via injected JS (CSS rules, `networkRequests()`, Playwright `boundingBox()`, and screenshots were used instead).
- Actual Google Maps iframe internal DOM and map-tile blocking in headless Chromium vs normal mobile browsers were not audited beyond observing the dark box in `step_9_shot_2_lokasi_drawer_390.png`.
- Standalone `public/print/` A6 print card implementation was excluded per scope lock.
