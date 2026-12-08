// Validasi file kurikulum, Jalur Kalimat, dan tes penempatan:
//   node tools/validate-content.mjs content/level*.json content/grammar-*.json content/placement.json
import fs from 'node:fs';

const POS = new Set(['n', 'v', 'adj', 'adv', 'prep', 'conj', 'pron', 'det', 'phr', 'num', 'int']);
const OLD_TYPES = new Set(['choice', 'fill', 'order', 'fix']);
const GRAMMAR_TYPES = new Set(['choice', 'fill', 'order', 'fix', 'transform', 'build', 'write']);
const STAGE_SPEC = {
  A: { start: 1, count: 7 },
  B: { start: 8, count: 9 },
  C: { start: 17, count: 5 },
  D: { start: 22, count: 8 },
  E: { start: 30, count: 7 },
};
const EMOJI = /\p{Extended_Pictographic}/u;
const AI_TRACE = /\b(claude|anthropic|chatgpt|openai|as an ai|ai-generated)\b/i;
const UNIT_ID_RE = /^l[1-5]u\d{2}$/;
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
const norm = (s) => String(s)
  .replace(/[‘’‚‛′´`]/g, "'")
  .replace(/[“”„‟″]/g, '"')
  .trim()
  .replace(/[.?!]+$/, '')
  .replace(/\s+/g, ' ')
  .toLowerCase();
const str = (v) => typeof v === 'string' && v.trim().length > 0;

let errors = 0, warns = 0;
const seenAcross = new Map();

function detectKind(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return 'unknown';
  if (typeof data.stage === 'string' || Array.isArray(data.lessons)) return 'grammar';
  if (Array.isArray(data.questions) && Array.isArray(data.bands)) return 'placement';
  if (data.level != null || Array.isArray(data.units)) return 'level';
  return 'unknown';
}

function validateBaseExercise(x, w, err, warn, types) {
  if (!x || typeof x !== 'object') return err(w, 'harus objek');
  if (!types.has(x.type)) return err(w, `type tidak dikenal: ${x.type}`);
  if (x.type !== 'write' && !str(x.explain)) err(w, 'explain wajib');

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
  } else if (x.type === 'transform') {
    if (!str(x.q)) err(w, 'q wajib');
    if (!str(x.task)) err(w, 'task wajib');
    if (!Array.isArray(x.answer) || !x.answer.length || !x.answer.every(str)) err(w, 'answer harus array string');
    else if (x.answer.some((a) => norm(a) === norm(x.q))) warn(w, 'ada jawaban yang sama persis dengan kalimat asal');
  } else if (x.type === 'build') {
    if (!str(x.q)) err(w, 'q wajib');
    if (!Array.isArray(x.hint) || !x.hint.length || !x.hint.every(str)) err(w, 'hint harus array string tidak kosong');
    if (!Array.isArray(x.answer) || !x.answer.length || !x.answer.every(str)) err(w, 'answer harus array string');
  } else if (x.type === 'write') {
    if (!str(x.q)) err(w, 'q wajib');
    if (!Number.isInteger(x.count) || x.count < 1 || x.count > 5) err(w, 'count harus integer 1..5');
    if (!str(x.pattern)) err(w, 'pattern wajib');
    if (!Array.isArray(x.checklist) || x.checklist.length < 2 || x.checklist.length > 5 || !x.checklist.every(str)) {
      err(w, 'checklist harus 2-5 string');
    }
    if (!Array.isArray(x.samples) || x.samples.length < 2 || x.samples.length > 5) {
      err(w, 'samples harus 2-5 item');
    } else {
      x.samples.forEach((s, si) => {
        if (!s || !str(s.en) || !str(s.arti)) err(`${w}.samples[${si}]`, 'en dan arti wajib');
      });
    }
  }
}

// Pass 1: baca semua file dan kumpulkan unit id dari file level
const entries = [];
const knownUnits = new Set();
for (const file of process.argv.slice(2)) {
  const entry = { file, raw: null, data: null, kind: 'unknown', parseErr: null };
  try {
    entry.raw = fs.readFileSync(file, 'utf8');
    entry.data = JSON.parse(entry.raw);
    entry.kind = detectKind(entry.data);
    if (entry.kind === 'level' && Array.isArray(entry.data.units)) {
      for (const u of entry.data.units) if (u && str(u.id)) knownUnits.add(u.id);
    }
  } catch (e) {
    entry.parseErr = e.message;
  }
  entries.push(entry);
}

// Pass 2: validasi tiap file sesuai jenisnya
for (const entry of entries) {
  const { file, raw, data, kind, parseErr } = entry;
  const err = (where, msg) => { errors++; console.log(`  ERROR ${where}: ${msg}`); };
  const warn = (where, msg) => { warns++; console.log(`  warn  ${where}: ${msg}`); };
  console.log(`\n${file}`);
  if (parseErr) { err('file', parseErr); continue; }
  if (EMOJI.test(raw)) err('file', 'mengandung emoji');
  if (AI_TRACE.test(raw)) err('file', 'mengandung jejak AI');

  if (kind === 'level') {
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
      else g.exercises.forEach((x, i) => validateBaseExercise(x, `${G}.exercises[${i}]`, err, warn, OLD_TYPES));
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
  } else if (kind === 'grammar') {
    const st = data.stage;
    const spec = STAGE_SPEC[st];
    if (!spec) err('stage', `harus A..E (dapat: ${st})`);
    const fnMatch = file.match(/grammar-([a-e])\.json$/i);
    if (fnMatch && spec && fnMatch[1].toUpperCase() !== st) {
      err('stage', `file ${file} harus stage ${fnMatch[1].toUpperCase()}, bukan ${st}`);
    }
    for (const k of ['title', 'subtitle', 'cefr']) if (!str(data[k])) err(k, 'wajib diisi');
    if (!Array.isArray(data.lessons) || !data.lessons.length) { err('lessons', 'kosong'); continue; }
    if (spec && data.lessons.length !== spec.count) {
      err('lessons', `tahap ${st} harus punya ${spec.count} pelajaran (dapat ${data.lessons.length})`);
    }

    let nEx = 0;
    data.lessons.forEach((les, li) => {
      const W = les?.id || `lesson#${li + 1}`;
      if (!les || typeof les !== 'object') return err(W, 'harus objek');
      if (spec) {
        const expectId = `g${String(spec.start + li).padStart(2, '0')}`;
        if (les.id !== expectId) err(W, `id harus ${expectId}`);
      } else if (!/^g\d{2}$/.test(les.id || '')) {
        err(W, 'id harus berformat g01..g36');
      }
      for (const k of ['title', 'titleEn', 'goal', 'summary']) if (!str(les[k])) err(W, `${k} wajib`);
      if (!Array.isArray(les.explain) || les.explain.length < 3 || !les.explain.every(str)) {
        err(W, 'explain harus 3-6 paragraf');
      } else if (les.explain.length > 6) {
        warn(W, `explain ${les.explain.length} paragraf (target 3-6)`);
      }

      if (!Array.isArray(les.formula) || les.formula.length < 1 || les.formula.length > 4) {
        err(W, 'formula wajib 1-4 baris');
      } else {
        les.formula.forEach((f, i) => {
          const w = `${W}.formula[${i}]`;
          if (!f || typeof f !== 'object') return err(w, 'harus objek');
          for (const k of ['label', 'pattern', 'example']) if (!str(f[k])) err(w, `${k} wajib`);
        });
      }

      if (les.table !== undefined) {
        if (!les.table || !Array.isArray(les.table.head) || !les.table.head.length || !Array.isArray(les.table.rows)) {
          err(W, 'table butuh head & rows');
        } else {
          les.table.rows.forEach((r, i) => {
            if (!Array.isArray(r) || r.length !== les.table.head.length) err(`${W}.table.rows[${i}]`, 'jumlah kolom beda dengan head');
          });
        }
      }

      if (!Array.isArray(les.examples) || les.examples.length !== 6) {
        err(W, `examples harus tepat 6 (dapat ${Array.isArray(les.examples) ? les.examples.length : 0})`);
      } else {
        les.examples.forEach((x, i) => {
          for (const k of ['en', 'arti']) if (!x || !str(x[k])) err(`${W}.examples[${i}]`, `${k} wajib`);
        });
      }

      if (!Array.isArray(les.mistakes) || les.mistakes.length !== 4) {
        err(W, `mistakes harus tepat 4 (dapat ${Array.isArray(les.mistakes) ? les.mistakes.length : 0})`);
      } else {
        les.mistakes.forEach((x, i) => {
          for (const k of ['wrong', 'right', 'note']) if (!x || !str(x[k])) err(`${W}.mistakes[${i}]`, `${k} wajib`);
        });
      }

      if (les.links !== undefined) {
        if (!Array.isArray(les.links)) err(W, 'links harus array');
        else {
          les.links.forEach((uid, i) => {
            if (!str(uid) || !UNIT_ID_RE.test(uid)) err(`${W}.links[${i}]`, `format id unit tidak valid: "${uid}"`);
            else if (knownUnits.size && !knownUnits.has(uid)) err(`${W}.links[${i}]`, `unit "${uid}" tidak ditemukan di file level`);
          });
        }
      }

      if (!Array.isArray(les.exercises) || les.exercises.length < 10) {
        err(W, `exercises minimal 10 (dapat ${Array.isArray(les.exercises) ? les.exercises.length : 0})`);
      } else {
        if (les.exercises.length > 14) warn(W, `exercises ${les.exercises.length} (target 10-14)`);
        let writeCount = 0;
        les.exercises.forEach((x, i) => {
          validateBaseExercise(x, `${W}.exercises[${i}]`, err, warn, GRAMMAR_TYPES);
          if (x && x.type === 'write') writeCount++;
        });
        if (writeCount !== 1) err(W, `harus tepat 1 latihan write (dapat ${writeCount})`);
        else if (les.exercises[les.exercises.length - 1]?.type !== 'write') err(W, 'latihan write harus di posisi paling akhir');
        nEx += les.exercises.length;
      }
    });
    console.log(`  Tahap ${st} | ${data.lessons.length} pelajaran | latihan ${nEx}`);
  } else if (kind === 'placement') {
    if (!str(data.title)) err('title', 'wajib diisi');
    if (!Array.isArray(data.questions) || data.questions.length !== 25) {
      err('questions', `harus tepat 25 soal (dapat ${Array.isArray(data.questions) ? data.questions.length : 0})`);
    } else {
      const perLevel = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      let prevLv = 1;
      data.questions.forEach((q, i) => {
        const w = `questions[${i}]`;
        if (!q || typeof q !== 'object') return err(w, 'harus objek');
        if (q.type !== 'choice') err(w, `type harus choice (dapat: ${q.type})`);
        else validateBaseExercise(q, w, err, warn, OLD_TYPES);
        if (!Number.isInteger(q.level) || q.level < 1 || q.level > 5) err(w, 'level harus 1..5');
        else {
          perLevel[q.level]++;
          if (q.level < prevLv) warn(w, `urutan level turun (${prevLv} -> ${q.level})`);
          prevLv = q.level;
        }
        if (!STAGE_SPEC[q.stage]) err(w, `stage harus A..E (dapat: ${q.stage})`);
      });
      for (const lv of [1, 2, 3, 4, 5]) {
        if (perLevel[lv] !== 5) err('questions', `level ${lv} harus tepat 5 soal (dapat ${perLevel[lv]})`);
      }
    }

    if (!Array.isArray(data.bands) || !data.bands.length) {
      err('bands', 'wajib diisi');
    } else {
      let prevMin = -1;
      data.bands.forEach((b, i) => {
        const w = `bands[${i}]`;
        if (!b || typeof b !== 'object') return err(w, 'harus objek');
        if (!Number.isInteger(b.min) || b.min < 0) err(w, 'min harus integer >= 0');
        else {
          if (i === 0 && b.min !== 0) err(w, 'band pertama harus mulai dari min 0');
          if (b.min <= prevMin) err(w, `min harus urut naik (${b.min} <= ${prevMin})`);
          prevMin = b.min;
        }
        if (!str(b.startUnit) || !UNIT_ID_RE.test(b.startUnit)) err(w, `startUnit tidak valid: "${b.startUnit}"`);
        else if (knownUnits.size && !knownUnits.has(b.startUnit)) err(w, `startUnit "${b.startUnit}" tidak ditemukan di file level`);
        if (!STAGE_SPEC[b.stage]) err(w, `stage harus A..E (dapat: ${b.stage})`);
        if (!str(b.label)) err(w, 'label wajib');
      });
    }
    console.log(`  Tes penempatan | ${data.questions?.length || 0} soal | ${data.bands?.length || 0} band`);
  } else {
    err('file', 'bentuk file tidak dikenali (bukan level, grammar stage, atau placement)');
  }
}
console.log(`\n${errors} error, ${warns} peringatan`);
process.exit(errors ? 1 : 0);
