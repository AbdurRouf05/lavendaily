# Skema konten Jalur Kalimat

Pelengkap `docs/GRAMMAR-PLAN.md`. Satu file per tahap supaya bisa dikerjakan paralel:

| File | Tahap | Pelajaran (id) |
|---|---|---|
| `content/grammar-a.json` | A. Anatomi kalimat | g01-g07 |
| `content/grammar-b.json` | B. Peta waktu | g08-g16 |
| `content/grammar-c.json` | C. Memperkaya kata kerja | g17-g21 |
| `content/grammar-d.json` | D. Menggabungkan kalimat | g22-g29 |
| `content/grammar-e.json` | E. Kalimat kompleks untuk IELTS | g30-g36 |
| `content/placement.json` | Tes penempatan | - |

Urutan dan judul pelajaran mengikuti daftar di `GRAMMAR-PLAN.md` (nomor 1-36 = g01-g36).

## File tahap

```json
{
  "stage": "A",
  "title": "Anatomi kalimat",
  "subtitle": "Pondasi: subjek, kata kerja, frasa benda, auxiliary",
  "cefr": "A1-A2",
  "lessons": [ /* Lesson */ ]
}
```

## Lesson

```json
{
  "id": "g01",
  "title": "Subjek + kata kerja + objek",
  "titleEn": "Sentence basics: S + V + O",
  "goal": "Bisa membuat kalimat lengkap yang selalu punya subjek dan kata kerja.",
  "summary": "1-2 kalimat ringkasan (bahasa Indonesia).",
  "explain": ["3-6 paragraf. Boleh **tebal** dan `kode`. Jelaskan KENAPA, dan bedanya dengan bahasa Indonesia."],
  "formula": [
    { "label": "Positif", "pattern": "S + V(s/es) + O", "example": "She drinks coffee." },
    { "label": "Negatif", "pattern": "S + do/does not + V1 + O", "example": "She doesn't drink coffee." },
    { "label": "Tanya", "pattern": "Do/Does + S + V1 + O?", "example": "Does she drink coffee?" }
  ],
  "table": { "head": ["..."], "rows": [["..."]] },
  "examples": [ { "en": "...", "arti": "..." } ],
  "mistakes": [ { "wrong": "...", "right": "...", "note": "..." } ],
  "links": ["l1u04", "l1u05"],
  "exercises": [ /* Exercise, 10-14 butir, urut dari dibimbing ke bebas */ ]
}
```

- `table` opsional. `formula` 1-4 baris (wajib). `examples` tepat 6. `mistakes` tepat 4 (kesalahan khas penutur Indonesia).
- `links`: id unit (`l<level>u<NN>`) yang grammar-nya sama topiknya (lihat judul grammar unit di `content/levelN.json`). Boleh kosong.

## Exercise

Tipe lama (sama persis dengan unit):

```json
{ "type": "choice", "q": "Raka ___ from Jakarta.", "options": ["am","is","are"], "answer": 1, "explain": "..." }
{ "type": "fill",   "q": "Lila and I ___ from Bandung. (be)", "answer": ["are"], "explain": "..." }
{ "type": "order",  "words": ["you","from?","are","Where"], "answer": "Where are you from?", "explain": "..." }
{ "type": "fix",    "q": "She are a student.", "answer": ["She is a student.","She's a student."], "explain": "..." }
```

Tipe baru:

```json
{ "type": "transform", "q": "She works here.", "task": "Jadikan negatif",
  "answer": ["She doesn't work here.", "She does not work here."], "explain": "..." }

{ "type": "build", "q": "Dia tidak minum kopi di pagi hari.", "hint": ["she", "drink", "coffee", "in the morning"],
  "answer": ["She doesn't drink coffee in the morning.", "She does not drink coffee in the morning."], "explain": "..." }

{ "type": "write", "q": "Tulis 3 kalimat tentang kebiasaan pagimu.", "count": 3,
  "pattern": "S + V(s/es) + ...",
  "checklist": ["Setiap kalimat punya subjek dan kata kerja.", "He/she/it memakai -s/-es."],
  "samples": [ { "en": "I wake up at six.", "arti": "Aku bangun jam enam." } ] }
```

- `transform` dan `build`: daftarkan SEMUA jawaban benar yang wajar (bentuk singkat dan panjang, variasi urutan keterangan). Pencocokan mengabaikan huruf besar, spasi ganda, dan tanda baca akhir.
- `write`: tidak dinilai otomatis. `count` 1-5, `checklist` 2-5 butir, `samples` 2-5.
- Komposisi per pelajaran: 3-4 tipe lama, 3-4 `transform`, 2-3 `build`, tepat 1 `write` di akhir.

## Placement (`content/placement.json`)

```json
{
  "title": "Tes penempatan",
  "questions": [
    { "type": "choice", "q": "...", "options": ["..."], "answer": 0, "level": 1, "stage": "A", "explain": "..." }
  ],
  "bands": [
    { "min": 0,  "startUnit": "l1u01", "stage": "A", "label": "Mulai dari dasar" }
  ]
}
```

- 25 soal `choice`, 5 per level (level 1-5, berurutan dari mudah ke sulit). `stage` = tahap Jalur Kalimat yang diuji soal itu.
- `bands`: skor benar minimal (urut naik) menentukan `startUnit` dan tahap awal Jalur Kalimat.

## Aturan gaya (sama dengan kurikulum unit)

- Penjelasan dalam bahasa Indonesia yang santai tapi rapi. Contoh dan jawaban dalam bahasa Inggris (British spelling seperti di unit).
- Tanpa emoji. Tanpa jejak AI. Tokoh contoh: Raka, Lila, Dimas, Sari, Budi, dll. Latar Indonesia/Australia/UK.
- Jalankan `node tools/validate-content.mjs content/grammar-*.json content/placement.json` sampai 0 ERROR.
