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
- [ ] Offline-first store (`store.js`)
- [ ] Curriculum Level 1 — A1 Dasar (`content/level1.json`, 0/12 units)
- [ ] Curriculum Level 2 — A2 Dasar Lanjut (`content/level2.json`, 0/12 units)
- [ ] Curriculum Level 3 — B1 Menengah (`content/level3.json`, 0/12 units)
- [ ] Curriculum Level 4 — B2 Menengah Atas (`content/level4.json`, 0/12 units)
- [ ] Curriculum Level 5 — C1 / IELTS 7 (`content/level5.json`, 3/12 units)
- [ ] Excel backup import/export (`xlsx.js`, `backup.js`)
- [ ] Full end-to-end integration & sync verification

## Priority Order
1. Implement `store.js` so the app boots cleanly and syncs with `/api/sync`.
2. Complete all 5 curriculum levels (`content/level1.json` .. `content/level5.json`), starting with Level 5 and Level 1–2 so daily study and IELTS prep can be used immediately, then Level 3–4.
3. Implement `xlsx.js` and `backup.js` for daily Excel backup/restore.
4. Run full browser and sync verification, then deploy to `main`.
