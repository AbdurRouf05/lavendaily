# Rencana: Jalur Kalimat (grammar dari dasar sampai bisa bikin kalimat sendiri)

## Masalah sekarang
- Grammar hanya numpang di tiap unit (1 pelajaran per unit, ikut topik). Urutannya mengikuti topik, bukan logika membangun kalimat.
- Latihannya kebanyakan mengenali (pilih, isi satu kata, susun kata), belum melatih **memproduksi** kalimat utuh.
- Level 1 terasa terlalu mudah karena kosakatanya sangat dasar, padahal yang dibutuhkan adalah kerangka grammar yang rapi.

## Usulan inti
Tambahkan **jalur grammar terpisah**, "Jalur Kalimat", yang berjalan berdampingan dengan unit kosakata.
- Unit level 1-5 tetap ada untuk kosakata, frasa, dan konteks topik.
- Jalur Kalimat adalah tulang punggung grammar: urut, bertahap, dan setiap pelajaran berakhir dengan **membuat kalimat sendiri**.
- Pelajaran yang topiknya sama dengan grammar di unit diberi tautan "dipakai di unit lXuYY", jadi tidak ada materi ganda.

## Struktur: 5 tahap, sekitar 36 pelajaran

### Tahap A. Anatomi kalimat (pondasi)
1. Subjek + kata kerja + objek: kenapa bahasa Inggris wajib punya subjek dan kata kerja
2. To be vs kata kerja biasa ("I am work" vs "I work")
3. Frasa benda: a/an/the + kata sifat + benda (urutan terbalik dari bahasa Indonesia)
4. Jamak, countable vs uncountable
5. Kata ganti: I/me/my/mine, he/him/his
6. Preposisi dasar tempat dan waktu
7. Sistem auxiliary: do/be/have/modal sebagai "kunci" kalimat negatif dan pertanyaan

### Tahap B. Peta waktu (sistem tenses)
8. Garis waktu: semua tense dalam satu gambar
9. Present simple vs present continuous
10. Past simple (regular dan irregular)
11. Past continuous dan cerita masa lalu
12. Present perfect: penghubung masa lalu dan sekarang
13. Present perfect continuous, for/since
14. Past perfect: urutan dua kejadian
15. Masa depan: will vs going to vs present continuous
16. Rangkuman: memilih tense yang tepat dari konteks

### Tahap C. Memperkaya kata kerja
17. Modal: can/could/should/must/might
18. Pola kata kerja: verb + -ing vs verb + to
19. Passive voice
20. Have/get something done
21. Phrasal verbs yang paling sering dipakai

### Tahap D. Menggabungkan kalimat
22. and/but/so/because: kalimat majemuk
23. Klausa waktu: when/while/before/after/as soon as
24. Relative clause: who/which/that/where
25. Conditional 0 dan 1
26. Conditional 2 dan 3
27. Reported speech
28. Noun clause: what/that/whether ("I don't know what he wants")
29. Kontras dan konsesi: although/despite/however

### Tahap E. Kalimat kompleks untuk IELTS
30. Variasi pembuka kalimat
31. Participle clause
32. Nominalisasi
33. Kalimat penekanan: cleft dan inversi
34. Hedging
35. Kohesi antarparagraf
36. Klinik kalimat panjang: memecah dan menggabungkan

Tahap A-B setara A1-A2 tapi lebih dalam. Tahap C-D setara B1-B2, dan Tahap E setara C1. Tahap D-E tetap bisa diambil kapan saja karena masing-masing berdiri sendiri.

## Isi satu pelajaran
1. **Konsep** singkat dalam bahasa Indonesia: kenapa aturannya begitu, dan bedanya dengan bahasa Indonesia.
2. **Rumus** kalimat: `S + am/is/are + V-ing + ...`, dengan tabel positif, negatif, dan pertanyaan.
3. **Contoh** 6 kalimat.
4. **Jebakan** 4 kesalahan khas penutur Indonesia.
5. **Latihan bertahap**, dari dibimbing ke bebas:
   - `choice`, `fill`, `order`: sudah ada di aplikasi.
   - `transform` (baru): ubah kalimat. Contoh: "She works here." menjadi negatif, menjadi pertanyaan, menjadi past.
   - `build` (baru): terjemahkan dari bahasa Indonesia ke kalimat utuh, dengan petunjuk kata. Semua jawaban benar didaftarkan.
   - `write` (baru): buat kalimat sendiri sesuai pola tentang hidupmu ("Tulis 3 kalimat tentang kebiasaan pagimu"). Tidak dinilai otomatis. Kamu cek sendiri dengan daftar periksa dan contoh jawaban.
6. **Kalimat buatanku**: kalimat dari latihan `write` bisa disimpan sebagai kartu setoran (dengan artinya), jadi pacarmu bisa mengecek lewat arti bahasa Indonesianya.

## Mengatasi Level 1 yang terlalu mudah
- **Tes penempatan** (sekitar 25 soal) di awal tab Belajar. Hasilnya mengatur unit awal (`startUnit`) dan tahap Jalur Kalimat.
- Tombol **"Sudah kuasai"** per unit dan per level, supaya kartu kosakata yang sudah dihafal tidak masuk antrean setoran.

## Alur harian
- Kartu "Grammar hari ini" di beranda: satu pelajaran Jalur Kalimat setiap 2-3 hari, diselingi ulangan latihan pelajaran sebelumnya.
- Setoran tetap seperti sekarang, ditambah kartu "kalimat buatanku".

## Pekerjaan teknis
1. Skema `content/grammar.json`: `stages[] > lessons[]`, dengan field yang sama seperti `grammar` unit ditambah `formula`, `links` (id unit terkait), dan tipe latihan baru. Validator diperluas.
2. `learn.js` dan `learn.css`: bagian "Jalur Kalimat" di peta belajar, halaman pelajaran, serta pemeriksa untuk `transform`, `build`, dan `write`.
3. Tes penempatan dan tombol "Sudah kuasai" (`learn.js`, `app.js`).
4. Integrasi kartu "kalimat buatanku" ke setoran (`app.js`).
5. Konten: 36 pelajaran, dikerjakan per tahap, maksimal 2-3 agent sekaligus.

## Urutan pengerjaan
1. Skema, validator, dan UI dengan 2 pelajaran contoh (Tahap A no. 1 dan 7). Dicek dulu tampilannya.
2. Konten Tahap A dan B, plus tes penempatan.
3. Konten Tahap C, D, dan E.
4. Kartu "kalimat buatanku" dan tombol "Sudah kuasai".
