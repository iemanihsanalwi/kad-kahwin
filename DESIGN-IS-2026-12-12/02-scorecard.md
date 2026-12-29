# Dieter Rams Scorecard (`DESIGN-IS-2026-12-12`)

1. Good design is innovative — Score: 2/3
   Evidence: `01-evidence.md` §1 & §4 (`StationeryPlane.tsx:14`, `stationeryShader.ts:19-139`, `qr.ts:1-503`, `AdminStudio.tsx:328-390`).
   Justification: The app pairs a physical-card 2.5D WebGL watercolor dissolve and client-side 1080×1920 composite exporter without a server, though the core invitation still follows a standard linear slideshow + bottom-dock pattern.

2. Good design makes a product useful — Score: 2/3
   Evidence: `01-evidence.md` §1 & §3 (`DockDrawers.tsx:114-419`, `InvitationPage.tsx:39-41`, `useMasterTimeline.ts:203,207`).
   Justification: Every guest task (Maps/Waze, schedule, WhatsApp RSVP, Bank Islam copy, contacts) and admin PNG/PDF export completes cleanly, but unpausable autoplay behind open drawers and a 5.5s-only Scene 4 Maps button add unnecessary friction.

3. Good design is aesthetic — Score: 1/3
   Evidence: `01-evidence.md` §2 (`index-DMfrlPWo.css`, `BottomDock.tsx:15-19`, `SceneOverlays.tsx:214`, `DockDrawers.tsx:114-120`).
   Justification: While the physical card artwork and plum/olive typography look refined, the compiled stylesheet fragments into 24 font sizes and 38 hex/alpha colors, truncates `"Salam Kaut"` to `"Salam K..."` at 320px, offsets Scene 4 asymmetrically, and shows a dark empty box when the Maps iframe fails to paint.

4. Good design makes a product understandable — Score: 1/3
   Evidence: `01-evidence.md` §1, §3 & §5 (`ProgressScrubber.tsx:25-56`, `useBackgroundAudio.ts:75-110`, `AdminStudio.tsx:114,121,298`, `DockDrawers.tsx:27,259,322`).
   Justification: Over 16 mixed Malay/English labels, surfaced developer jargon (`"wedding.config.json"`, `"Kanvas WebGL"`, `"2D canvas context unavailable"`), a blind 3px scrubber with no chapter labels, and an `AudioToggle` first-tap race undermine clarity.

5. Good design is unobtrusive — Score: 2/3
   Evidence: `01-evidence.md` §1 & §4 (`InvitationPage.tsx:19`, `StageCanvas.tsx:28-54`, `BottomDock.tsx:26`).
   Justification: Chrome is quiet with zero unsolicited modals or badges on load, yet continuous vertex waves, ribbon sheen, and 72 floating particles compete continuously with reading and ignore `prefers-reduced-motion`.

6. Good design is honest — Score: 2/3
   Evidence: `01-evidence.md` §3 (`DockDrawers.tsx:322`, `AdminStudio.tsx:105,205,423`, `exporter.ts:106-108`, `public/wedding.config.json:87`).
   Justification: Copy avoids inflation and dark patterns, but the `"A6 Cetak (105×148mm)"` button omits its 83.25mm pillarboxed crop and the PIN lock icon implies security while shipping `"037172"` in plaintext JSON.

7. Good design is long-lasting — Score: 2/3
   Evidence: `01-evidence.md` §1 & §3 (`src/index.css:3-18`, `StationeryPlane.tsx:70`, `StageCanvas.tsx:48-52`).
   Justification: The classic serif/script editorial palette will age gracefully, though heavy reliance on a continuous Three.js Bloom/particle pipeline introduces avoidable fragility and dated motion-card heaviness over time.

8. Good design is thorough down to the last detail — Score: 0/3
   Evidence: `01-evidence.md` §2 & §5 (`StageCanvas.tsx:43`, `DockDrawers.tsx:72-88,227-296`, `AdminStudio.tsx:483-492`, `qr.ts:141-143`, live tap-target audit).
   Justification: Four or more critical states and craft details fail across `/` and `/admin`: missing WebGL loading UI, `ErrorBoundary`, `webglcontextlost`, clipboard error handling, `<h1>` landmarks, `focus-visible` rings, dialog focus trap/Escape, keyboard file upload, WCAG >=3:1 borders, and >=44px tap targets.

9. Good design is environmentally friendly — Score: 0/3
   Evidence: `01-evidence.md` §4 (`StationeryPlane.tsx:14`, `useBackgroundAudio.ts:21`, `StageCanvas.tsx:28-54`, `dist/assets/three-vendor-j_HGHPDu.js`).
   Justification: The guest route eagerly downloads 17.41 MB (1.40 MB initial JS, 9.67 MB JPEGs, 6.30 MB preloaded MP3) before interaction, runs an unconditional `frameloop="always"` GPU render loop with Bloom, ignores `prefers-reduced-motion`, and ignores dark mode.

10. Good design is as little design as possible — Score: 1/3
    Evidence: `01-evidence.md` §1 & §4 (`SceneOverlays.tsx:218-278`, `DockDrawers.tsx:114-170`, `useMasterTimeline.ts:262-274`, `useWeddingConfig.ts:4-82`).
    Justification: Mounting 5 WebGL/postprocessing libraries to animate 6 static photos alongside duplicated Scene 4 / Lokasi / Hubungi affordances, 14+ dead exports/fields, and drifted fallback config adds substantial avoidable complexity.

Total Score: 13/30
