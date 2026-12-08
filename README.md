# Sakuradaily

Jurnal konsisten berdua: belajar bahasa Inggris (target IELTS band 7), gambar, dan kalistenik.
Setoran hafalan harian dicek pacar, progres tersinkron di semua HP, tetap jalan tanpa internet.

## Isi
- **Kurikulum Inggris** 5 level × 12 unit (A1 sampai C1/IELTS 7): kosakata, frasa sehari-hari, grammar, latihan, dan kalimat setoran. Ada di `content/level1.json` … `level5.json`.
- **Setoran** dengan pengulangan berjarak (1, 3, 7, 14, 30, 60 hari), paraf cap stempel, dan pesan dari pacar.
- **Galeri progres gambar**: dinding polaroid, linimasa, perbandingan awal vs sekarang, dan slideshow.
- **Kalistenik**: catatan set & repetisi, rekor pribadi.
- **Sinkron antar HP** tanpa akun, cukup kode ruang (link `/#gabung=KODE`).
- **Backup Excel** otomatis tiap hari, bisa dipulihkan kapan saja.
- **PWA offline-first** dengan splash screen.

## Struktur
| File | Isi |
|---|---|
| `index.html`, `app.js` | kerangka & alur utama aplikasi |
| `store.js` | data lokal (localStorage + IndexedDB) dan sinkron |
| `learn.js`, `learn.css` | tab Belajar |
| `gallery.js`, `gallery.css` | galeri gambar |
| `xlsx.js`, `backup.js` | baca/tulis Excel untuk backup |
| `icons.js`, `deco.js`, `style.css` | ikon, hiasan sakura, tema pink |
| `api/` | fungsi Vercel untuk sinkron (Postgres/Neon) |
| `sw.js` | service worker (offline) |

## Jalankan lokal
```
npm install
npx vercel dev
```
Butuh env `DATABASE_URL` (Postgres). Tanpa database, aplikasi tetap jalan dan menyimpan data di perangkat saja.

## Deploy
Push ke `main`, lalu Vercel deploy otomatis. Database Neon terhubung lewat integrasi Vercel (env `DATABASE_URL`).
**Setiap ada perubahan file, naikkan `VERSION` di `sw.js`** supaya HP mengunduh versi baru.

## Mengubah kurikulum
Edit `content/levelN.json`, lalu cek dengan:
```
node tools/validate-content.mjs content/level1.json content/level2.json content/level3.json content/level4.json content/level5.json
```

## Ganti nama aplikasi
`APP_NAME` di `app.js`, `<title>` dan `apple-mobile-web-app-title` di `index.html`, serta `name`/`short_name` di `manifest.webmanifest`.
