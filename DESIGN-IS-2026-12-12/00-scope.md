# Audit Scope (`DESIGN-IS-2026-12-12`)

- **Product Audited:** Kad Kahwin Motion
  - Live URLs: `https://majlisalya.iemanalya.com` (guest invitation `/`) and `https://majlisalya.iemanalya.com/admin` (export studio)
  - Repository Path: `c:\Users\ieman\Desktop\Kad Kahwin Fizikal v2`
- **Surfaces Audited:**
  - Guest motion wedding invitation (`src/pages/InvitationPage.tsx`, `src/components/*`, `src/hooks/*`, `src/shaders/*`, `src/lib/qr.ts`, `index.html`, `public/wedding.config.json`)
  - Admin export studio (`src/pages/AdminStudio.tsx`, `src/lib/exporter.ts`, `src/types/stage.ts`)
  - *(Standalone A6 print card at `public/print/` excluded from scoring except where linked from `/admin`.)*
- **Primary Users & Tasks:**
  - **Wedding guests (mobile-first, 320px–430px):** View invitation details, open Google Maps / Waze or scan location QR for Dataran Pachitan, review schedule and dress code, submit RSVP via WhatsApp, copy Bank Islam details, and call or WhatsApp family hosts.
  - **Wedding hosts / admin (desktop & mobile):** Unlock `/admin`, preview the 6 scene keyframes, preview temporary QR overrides, and export 1080×1920 PNG/JPEG cards or 6-page 9:16/A6 PDFs.
- **Constraints:**
  - 100% static Cloudflare Pages hosting with zero backend databases.
  - Physical-card brand parity: `#6D1D46` (plum), `#3D4A26` (olive), `#2B2B2B` (charcoal), `#FAF9F7` (ivory cotton paper), `#EAE7E2` (studio backdrop), `#D4CFC7` (stone border); `Bonheur Royale`, `Cormorant Garamond`, `Lora`, `Montserrat`; zero `text-transform: uppercase` or `lowercase`.
  - Audited jointly against Dieter Rams' 10 "Good design is..." principles (`design-is`) and `design-taste-frontend` craft criteria (tap targets >=44px and >=8px spacing, contrast, keyboard & focus accessibility, pause controls for motion >5s, `prefers-reduced-motion`, bundle economy), explicitly waiving `design-taste-frontend` restrictions that conflict with the user's brief (fixed plum/olive physical stationery palette and Three.js motion architecture).
- **Audit Date:** 2026-12-12
