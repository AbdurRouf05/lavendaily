# Lavendaily v2 — Roadmap & Progress

## Architecture Overview
- Vanilla JS classic-script PWA (no framework, no bundler) deployed on Vercel with Neon Postgres (`DATABASE_URL`).
- Offline-first storage (`store.js`) syncing to `/api/sync` and `/api/photo`.
- 5-level English curriculum (60 units total: CEFR A1 to C1 / IELTS Band 7) in `content/level1.json` .. `content/level5.json`, validated via `tools/validate-content.mjs`.
- UI modules: core shell (`app.js`, `index.html`, `sw.js`), theme & decorations (`style.css`, `deco.js`, `icons.js`), curriculum UI (`learn.js`, `learn.css`), drawing gallery (`gallery.js`, `gallery.css`), and Excel backup (`xlsx.js`, `backup.js`).

## Current Status
- [x] Core shell & PWA (`app.js`, `index.html`, `sw.js`, `manifest.webmanifest`, `vercel.json`)
- [x] Theme, icons & decorations (`icons.js`, `deco.js`, `style.css`)
- [x] Learn UI (`learn.js`, `learn.css`)
- [x] Drawing gallery UI (`gallery.js`, `gallery.css`)
- [x] Sync API (`api/_lib.js`, `api/sync.js`, `api/photo.js`, `package.json`) & Neon Postgres provisioned
- [x] Local store (`store.js`, localStorage + IndexedDB, v1 migration). Sync engine (`/api/sync`) not wired yet: `Store.sync` is a stub
- [x] Curriculum Level 1 — A1 Dasar (`content/level1.json`, 12/12 units)
- [x] Curriculum Level 2 — A2 Dasar Lanjut (`content/level2.json`, 12/12 units)
- [x] Curriculum Level 3 — B1 Menengah (`content/level3.json`, 12/12 units)
- [x] Curriculum Level 4 — B2 Menengah Atas (`content/level4.json`, 12/12 units)
- [x] Curriculum Level 5 — C1 / IELTS 7 (`content/level5.json`, 12/12 units)
- [x] Jalur Kalimat — engineering & UI (`tools/validate-content.mjs`, `app.js`, `store.js`, `sw.js` v7, `learn.js`, `learn.css`):
  - [x] Content loader (`content/grammar-a.json`..`grammar-e.json`, `content/placement.json`) + validator for grammar & placement schemas
  - [x] Jalur Kalimat path (stages A–E), lesson page (konsep, rumus, tabel, contoh, jebakan, tautan unit), & new exercise checkers (`transform`, `build`, `write`)
  - [x] Placement test (~25 soal) setting `startUnit` & `startStage` (earlier stages optional, not locked)
  - [x] "Sudah kuasai" / "Batal kuasai" per unit & per level (skips mastered cards from setoran)
  - [x] "Kalimat buatanku" saved from `write` exercises into `cards` collection for normal spaced-repetition setoran
  - [x] Home card "Grammar hari ini" (next lesson every 2–3 days, otherwise review prompt)
- [ ] Excel backup (`xlsx.js`). `backup.js` currently exports/imports JSON (v2 and v1 files)
- [ ] Full end-to-end integration & sync verification

## Priority Order
1. Wire the sync engine into `store.js` (`Store.sync.*`, photo upload) against `/api/sync` and `/api/photo`.
2. Implement `xlsx.js` and switch `backup.js` to Excel (keep JSON import working).
3. Full browser and two-device sync verification.

## Level to IELTS band
A1 < 3, A2 3 - 3.5, B1 4 - 5, B2 5.5 - 6.5, C1 7 - 8 (shown in the Learn tab, `LEVELS` in `learn.js`).
