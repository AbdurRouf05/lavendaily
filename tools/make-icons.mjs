// Generate ikon PNG tanpa dependensi: node tools/make-icons.mjs
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'icons');
fs.mkdirSync(out, { recursive: true });

const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const TOP = [255, 220, 232], BOT = [232, 121, 165], HEART = [255, 255, 255], BLUSH = [255, 158, 194];

// Warna pada koordinat unit (0..1). Mengembalikan [r,g,b,a] atau null.
function sample(u, v, rounded, heartScale) {
  if (rounded) {
    const r = 0.22, dx = Math.max(r - u, 0, u - (1 - r)), dy = Math.max(r - v, 0, v - (1 - r));
    if (dx * dx + dy * dy > r * r) return null;
  }
  let col = mix(TOP, BOT, v);
  // hati: (x²+y²-1)³ - x²y³ <= 0
  const x = (u - 0.5) / heartScale, y = -(v - 0.53) / heartScale;
  const q = x * x + y * y - 1;
  if (q * q * q - x * x * y * y * y <= 0) col = HEART;
  // pipi merah muda kecil di hati
  for (const cx of [0.4, 0.6]) {
    const ex = (u - cx) / 0.045, ey = (v - 0.56) / 0.026;
    if (ex * ex + ey * ey <= 1 && q * q * q - x * x * y * y * y <= 0) col = BLUSH;
  }
  // mata
  for (const cx of [0.42, 0.58]) {
    const ex = (u - cx) / 0.022, ey = (v - 0.5) / 0.03;
    if (ex * ex + ey * ey <= 1) col = [107, 43, 74];
  }
  return [...col, 255];
}
function render(size, { rounded, heartScale }) {
  const ss = 4, buf = Buffer.alloc(size * size * 4);
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    let acc = [0, 0, 0, 0];
    for (let sy = 0; sy < ss; sy++) for (let sx = 0; sx < ss; sx++) {
      const c = sample((px + (sx + 0.5) / ss) / size, (py + (sy + 0.5) / ss) / size, rounded, heartScale);
      if (c) acc = [acc[0] + c[0], acc[1] + c[1], acc[2] + c[2], acc[3] + 255];
    }
    const n = ss * ss, a = acc[3] / n, i = (py * size + px) * 4;
    if (a) { buf[i] = acc[0] / (acc[3] / 255); buf[i + 1] = acc[1] / (acc[3] / 255); buf[i + 2] = acc[2] / (acc[3] / 255); }
    buf[i + 3] = Math.round(a);
  }
  return png(size, size, buf);
}

const files = {
  'icon-192.png': render(192, { rounded: true, heartScale: 0.27 }),
  'icon-512.png': render(512, { rounded: true, heartScale: 0.27 }),
  'icon-maskable-512.png': render(512, { rounded: false, heartScale: 0.22 }),
  'apple-touch-icon.png': render(180, { rounded: false, heartScale: 0.26 }),
};
for (const [f, b] of Object.entries(files)) { fs.writeFileSync(path.join(out, f), b); console.log('✓', f, b.length, 'bytes'); }
