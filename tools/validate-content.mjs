// Validasi file kurikulum: node tools/validate-content.mjs content/level1.json [content/level2.json ...]
import fs from 'node:fs';

const POS = new Set(['n', 'v', 'adj', 'adv', 'prep', 'conj', 'pron', 'det', 'phr', 'num', 'int']);
const TYPES = new Set(['choice', 'fill', 'order', 'fix']);
const EMOJI = /\p{Extended_Pictographic}/u;
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
const norm = (s) => String(s).trim().replace(/[.?!]+$/, '').replace(/\s+/g, ' ').toLowerCase();

let errors = 0, warns = 0;
const seenAcross = new Map();

for (const file of process.argv.slice(2)) {
  const err = (where, msg) => { errors++; console.log(`  ERROR ${where}: ${msg}`); };
  const warn = (where, msg) => { warns++; console.log(`  warn  ${where}: ${msg}`); };
  const str = (v) => typeof v === 'string' && v.trim().length > 0;
  console.log(`\n${file}`);
  let raw, data;
  try { raw = fs.readFileSync(file, 'utf8'); data = JSON.parse(raw); }
  catch (e) { err('file', e.message); continue; }
  if (EMOJI.test(raw)) err('file', 'mengandung emoji');
  if (/\b(claude|anthropic|chatgpt|openai|as an ai|ai-generated)\b/i.test(raw)) err('file', 'mengandung jejak AI');

  const L = data.level;
  if (!Number.isInteger(L) || L < 1 || L > 5) err('level', 'harus 1..5');
  for (const k of ['code', 'title', 'subtitle']) if (!str(data[k])) err(k, 'wajib diisi');
  if (!Array.isArray(data.units) || !data.units.length) { err('units', 'kosong'); continue; }
  if (data.units.length !== 12) warn('units', `jumlah unit ${data.units.length} (target 12)`);

  let nV = 0, nP = 0, nD = 0, nX = 0;
  data.units.forEach((u, ui) => {
    const W = u.id || `unit#${ui + 1}`;
    const expectId = `l${L}u${String(ui + 1).padStart(2, '0')}`;
    if (u.id !== expectId) err(W, `id harus ${expectId}`);
    for (const k of ['title', 'titleEn', 'goal']) if (!str(u[k])) err(W, `${k} wajib`);
    const ids = new Map();
    const addId = (en, where) => {
      const s = slug(en);
      if (!s) return err(where, `en tidak menghasilkan id: "${en}"`);
      if (ids.has(s)) err(where, `bentrok id kartu dengan ${ids.get(s)} ("${en}")`);
      ids.set(s, where);
    };

    if (!Array.isArray(u.vocab)) err(W, 'vocab harus array');
    else {
      if (u.vocab.length < 20 || u.vocab.length > 28) warn(W, `vocab ${u.vocab.length} (target 20-25)`);
      u.vocab.forEach((v, i) => {
        const w = `${W}.vocab[${i}]`;
        for (const k of ['en', 'arti', 'ex', 'exArti']) if (!str(v[k])) err(w, `${k} wajib`);
        if (v.pos && !POS.has(v.pos)) err(w, `pos tidak dikenal: ${v.pos}`);
        if (!v.pos) warn(w, 'pos kosong');
        if (str(v.en)) {
          addId(v.en, w);
          const key = v.en.toLowerCase();
          if (seenAcross.has(key) && seenAcross.get(key) !== W) warn(w, `"${v.en}" juga ada di ${seenAcross.get(key)}`);
          else seenAcross.set(key, W);
        }
      });
      nV += u.vocab.length;
    }

    if (!Array.isArray(u.phrases)) err(W, 'phrases harus array');
    else {
      if (u.phrases.length < 8 || u.phrases.length > 14) warn(W, `phrases ${u.phrases.length} (target 10-12)`);
      u.phrases.forEach((p, i) => {
        const w = `${W}.phrases[${i}]`;
        for (const k of ['en', 'arti']) if (!str(p[k])) err(w, `${k} wajib`);
        if (str(p.en)) addId(p.en, w);
      });
      nP += u.phrases.length;
    }

    const g = u.grammar;
    if (!g || typeof g !== 'object') { err(W, 'grammar wajib'); return; }
    const G = `${W}.grammar`;
    for (const k of ['title', 'summary']) if (!str(g[k])) err(G, `${k} wajib`);
    if (!Array.isArray(g.explain) || g.explain.length < 2 || !g.explain.every(str)) err(G, 'explain minimal 2 paragraf');
    if (g.table) {
      if (!Array.isArray(g.table.head) || !Array.isArray(g.table.rows)) err(G, 'table butuh head & rows');
      else g.table.rows.forEach((r, i) => { if (!Array.isArray(r) || r.length !== g.table.head.length) err(`${G}.table.rows[${i}]`, 'jumlah kolom beda dengan head'); });
    }
    if (!Array.isArray(g.examples) || g.examples.length < 4) err(G, 'examples minimal 4');
    else g.examples.forEach((x, i) => { for (const k of ['en', 'arti']) if (!str(x[k])) err(`${G}.examples[${i}]`, `${k} wajib`); });
    if (!Array.isArray(g.mistakes) || g.mistakes.length < 3) err(G, 'mistakes minimal 3');
    else g.mistakes.forEach((x, i) => { for (const k of ['wrong', 'right', 'note']) if (!str(x[k])) err(`${G}.mistakes[${i}]`, `${k} wajib`); });

    if (!Array.isArray(g.exercises) || g.exercises.length < 8) err(G, 'exercises minimal 8');
    else g.exercises.forEach((x, i) => {
      const w = `${G}.exercises[${i}]`;
      if (!TYPES.has(x.type)) return err(w, `type tidak dikenal: ${x.type}`);
      if (!str(x.explain)) err(w, 'explain wajib');
      if (x.type === 'choice') {
        if (!str(x.q)) err(w, 'q wajib');
        if (!Array.isArray(x.options) || x.options.length < 2 || !x.options.every(str)) err(w, 'options minimal 2');
        else if (!Number.isInteger(x.answer) || x.answer < 0 || x.answer >= x.options.length) err(w, 'answer harus index option');
        else if (new Set(x.options.map(norm)).size !== x.options.length) err(w, 'options ada yang sama');
      } else if (x.type === 'fill') {
        if (!str(x.q) || !x.q.includes('___')) err(w, 'q harus berisi ___');
        if (!Array.isArray(x.answer) || !x.answer.length || !x.answer.every(str)) err(w, 'answer harus array string');
      } else if (x.type === 'fix') {
        if (!str(x.q)) err(w, 'q wajib');
        if (!Array.isArray(x.answer) || !x.answer.length || !x.answer.every(str)) err(w, 'answer harus array string');
        else if (x.answer.some((a) => norm(a) === norm(x.q))) err(w, 'jawaban sama dengan kalimat salah');
      } else if (x.type === 'order') {
        if (!Array.isArray(x.words) || x.words.length < 3 || !x.words.every(str)) err(w, 'words minimal 3');
        else if (!str(x.answer)) err(w, 'answer wajib');
        else {
          const a = x.answer.trim().split(/\s+/).sort().join(' ');
          const b = x.words.map((s) => s.trim()).sort().join(' ');
          if (a !== b) err(w, `words tidak sama persis dengan token answer\n      words : ${b}\n      answer: ${a}`);
        }
      }
    });
    nX += g.exercises?.length || 0;

    if (!Array.isArray(g.drill) || g.drill.length < 5) err(G, 'drill minimal 5');
    else {
      g.drill.forEach((d, i) => {
        const w = `${G}.drill[${i}]`;
        for (const k of ['arti', 'en']) if (!str(d[k])) err(w, `${k} wajib`);
        if (str(d.en)) addId(d.en, w);
      });
      nD += g.drill.length;
    }
    if (u.tip !== undefined && !str(u.tip)) err(W, 'tip kosong');
  });
  console.log(`  ${data.units.length} unit | vocab ${nV} | frasa ${nP} | drill ${nD} | latihan ${nX}`);
}
console.log(`\n${errors} error, ${warns} peringatan`);
process.exit(errors ? 1 : 0);
