# Lavendaily

Jurnal konsisten: setoran hafalan Inggris (dicek pacar), gambar, dan kalistenik.
HTML + CSS + JS murni, tanpa build, tanpa database. Data tersimpan di HP (localStorage + IndexedDB untuk foto).

## Jalankan lokal
```
npx serve .
```
Lalu buka http://localhost:3000

## Deploy gratis ke Vercel
1. Push folder ini ke GitHub.
2. Di vercel.com → Add New Project → import repo → Framework Preset: **Other** → Deploy.
   (Atau: `npx vercel` dari folder ini.)

## Ganti nama aplikasi
Ubah `APP_NAME` di `app.js`, `<title>` dan `apple-mobile-web-app-title` di `index.html`,
serta `name`/`short_name` di `manifest.webmanifest`.

## Ikon aplikasi
`node tools/make-icons.mjs` membuat ulang ikon PNG.

## Catatan
- Data hanya ada di HP yang dipakai. Gunakan menu **Lainnya → Backup** secara rutin.
- Kalau mengubah file dan ingin HP langsung dapat versi baru, naikkan `CACHE` di `sw.js`.
