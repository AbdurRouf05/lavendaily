'use strict';
/* =========================================================
   Sakuradaily — jurnal konsisten berdua
   - Data & sinkron: store.js   - Kurikulum: content/*.json
   - Belajar: learn.js          - Galeri: gallery.js
   - Backup Excel: backup.js    - Ikon: icons.js, hiasan: deco.js
   Ganti nama aplikasi: APP_NAME di sini, <title> di index.html,
   dan name/short_name di manifest.webmanifest.
   ========================================================= */
const T0 = performance.now();
const APP_NAME = 'Sakuradaily';
// Jarak ulang (hari) per level kartu. Level 0 = baru/salah.
const INTERVALS = [1, 1, 3, 7, 14, 30, 60];
const MAX_BOX = 6;
const MASTERED = 4;
const HABITS = [
  { k: 'eng', short: 'Inggris', icon: 'book', tab: 'learn' },
  { k: 'draw', short: 'Gambar', icon: 'brush', tab: 'draw' },
  { k: 'cali', short: 'Latihan', icon: 'body', tab: 'cali' },
];
const DEFAULT_PRESETS = ['Push-up', 'Pull-up', 'Squat', 'Dips', 'Plank (detik)', 'Lunges', 'Australian row'];
const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const ds = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => ds(new Date());
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ds(d); };
const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
const mondayOf = (s) => addDays(s, -((parse(s).getDay() + 6) % 7));
const fmtDate = (s) => { const d = parse(s); return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]}`; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
const wordCount = (s) => String(s).trim().split(/\s+/).length;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const I = (name, cls = '') => (window.ic ? window.ic(name, cls) : '');
const D = (name, cls = '') => (window.Deco && typeof window.Deco[name] === 'function' ? window.Deco[name](cls) : '');
const KINDS = () => window.STAMP_KINDS || ['heart', 'flower', 'star', 'bunny', 'strawberry', 'crown'];
const stampKind = (k) => (KINDS().includes(k) ? k : 'heart');
const STAMP = (k, label, cls = '') => (window.stampSVG ? window.stampSVG(stampKind(k), label, cls) : '');

/* ---------- state ---------- */
const UI = { tab: 'home', q: '', filter: 'all' };
let storeReady = false;
let syncedOnce = false;
let pendingJoin = null;
let pendingImport = null;
let backupPending = false;
let renderQueued = false;
const settings = () => Store.settings();
const setSettings = (p) => Store.patch('settings', 'main', p);
const presets = () => { const l = Store.get('presets', 'main')?.list; return Array.isArray(l) && l.length ? l : DEFAULT_PRESETS; };

// Indeks harian (dibangun ulang tiap render / tiap ada perubahan)
let IDX = null;
function idx() {
  if (IDX) return IDX;
  const group = (coll) => {
    const m = new Map();
    for (const r of Store.all(coll)) { if (!r.date) continue; if (!m.has(r.date)) m.set(r.date, []); m.get(r.date).push(r); }
    return m;
  };
  const draw = group('draw'), cali = group('cali'), eng = new Set();
  let first = settings().started || today();
  for (const r of Store.all('eng')) if (r.done) eng.add(r.id);
  for (const d of [...eng, ...draw.keys(), ...cali.keys()]) if (d < first) first = d;
  return (IDX = { draw, cali, eng, first });
}
const isDone = (d, k) => (k === 'eng' ? idx().eng.has(d) : idx()[k].has(d));

/** Streak beruntun dengan jatah libur per minggu (Senin–Minggu). */
function streak(k) {
  const start = idx().first;
  let d = today(), n = 0;
  const used = {};
  if (!isDone(d, k)) d = addDays(d, -1);
  while (d >= start) {
    if (isDone(d, k)) n++;
    else {
      const w = mondayOf(d);
      used[w] = (used[w] || 0) + 1;
      if (used[w] > settings().freeze) break;
    }
    d = addDays(d, -1);
  }
  return n;
}
function freezeLeft(k) {
  const t = today(), start = idx().first;
  let missed = 0;
  for (let d = mondayOf(t); d < t; d = addDays(d, 1)) if (d >= start && !isDone(d, k)) missed++;
  return Math.max(0, settings().freeze - missed);
}

/* ---------- kurikulum ---------- */
let CONTENT = null;
const UNITS = new Map();
let ORDER = [];
const GRAMMAR_LESSONS = new Map();
let GRAMMAR_ORDER = [];
const STAGE_KEYS = ['a', 'b', 'c', 'd', 'e'];
const fetchJSON = (url) => fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);
async function loadContent() {
  const [lvRaw, grRaw, placementRaw] = await Promise.all([
    Promise.all([1, 2, 3, 4, 5].map((n) => fetchJSON(`content/level${n}.json`))),
    Promise.all(STAGE_KEYS.map((k) => fetchJSON(`content/grammar-${k}.json`))),
    fetchJSON('content/placement.json'),
  ]);
  const levels = lvRaw.filter((x) => x && Array.isArray(x.units));
  UNITS.clear();
  ORDER = [];
  for (const L of levels) for (const u of L.units) { u.level = L.level; u.levelCode = L.code; UNITS.set(u.id, u); ORDER.push(u.id); }
  const stages = grRaw.filter((x) => x && typeof x.stage === 'string' && Array.isArray(x.lessons));
  GRAMMAR_LESSONS.clear();
  GRAMMAR_ORDER = [];
  for (const st of stages) {
    for (const les of st.lessons) {
      if (!les || !les.id) continue;
      les.stage = st.stage;
      les.stageTitle = st.title || '';
      les.cefr = st.cefr || '';
      GRAMMAR_LESSONS.set(les.id, les);
      GRAMMAR_ORDER.push(les.id);
    }
  }
  const placement = placementRaw && Array.isArray(placementRaw.questions) && Array.isArray(placementRaw.bands) ? placementRaw : null;
  CONTENT = { levels, grammar: { stages }, placement };
}
const courseCardId = (unitId, en) => `c_${unitId}_${slug(en)}`;
function unitItems(u) {
  if (!u) return [];
  if (u._items) return u._items;
  const items = [];
  for (const v of u.vocab || []) items.push({ kind: 'vocab', en: v.en, arti: v.arti, ex: v.ex || '', exArti: v.exArti || '', type: wordCount(v.en) > 1 ? 'frasa' : 'kata' });
  for (const p of u.phrases || []) items.push({ kind: 'phrase', en: p.en, arti: p.arti, ex: '', exArti: '', type: wordCount(p.en) >= 4 ? 'kalimat' : 'frasa' });
  for (const d of u.grammar?.drill || []) items.push({ kind: 'drill', en: d.en, arti: d.arti, ex: '', exArti: '', type: 'kalimat' });
  for (const it of items) { it.id = courseCardId(u.id, it.en); it.unit = u.id; }
  return (u._items = items);
}
function unitStats(unitId) {
  const items = unitItems(UNITS.get(unitId));
  const t = today();
  let introduced = 0, mastered = 0, due = 0, skipped = 0;
  for (const it of items) {
    const c = Store.get('cards', it.id);
    if (!c?.intro && !c?.mastered) continue;
    introduced++;
    if (c.mastered || c.box >= MASTERED) mastered++;
    if (c.mastered) skipped++;
    if (!c.mastered && c.due && c.due <= t) due++;
  }
  return { total: items.length, introduced, mastered, due, skipped };
}
function isUnitMastered(unitId) {
  const items = unitItems(UNITS.get(unitId));
  return items.length > 0 && items.every((it) => !!Store.get('cards', it.id)?.mastered);
}
function markUnitMastered(unitId) {
  const u = UNITS.get(unitId);
  if (!u) return;
  const t = today();
  for (const it of unitItems(u)) {
    const c = Store.get('cards', it.id);
    if (c?.mastered) continue;
    if (c) {
      Store.patch('cards', it.id, {
        mastered: true, box: MAX_BOX, due: null, intro: c.intro || t,
        prevBox: c.box || 0, prevDue: c.due || null, prevIntro: c.intro || null,
      });
    } else {
      Store.put('cards', it.id, {
        src: 'course', unit: it.unit, kind: it.kind, en: it.en, arti: it.arti, ex: it.ex, exArti: it.exArti, type: it.type,
        box: MAX_BOX, intro: t, due: null, right: 0, wrong: 0, added: t, mastered: true,
        prevBox: 0, prevDue: null, prevIntro: null,
      });
    }
  }
}
function unmarkUnitMastered(unitId) {
  const u = UNITS.get(unitId);
  if (!u) return;
  const t = today();
  for (const it of unitItems(u)) {
    const c = Store.get('cards', it.id);
    if (!c || !c.mastered) continue;
    if (c.prevIntro || c.right || c.wrong) {
      Store.patch('cards', it.id, {
        mastered: false, box: c.prevBox || 0, due: c.prevDue || t, intro: c.prevIntro || t,
        prevBox: null, prevDue: null, prevIntro: null,
      });
    } else {
      Store.del('cards', it.id);
    }
  }
}
function levelUnits(levelNum) {
  return (CONTENT?.levels || []).find((L) => +L.level === +levelNum)?.units || [];
}
function isLevelMastered(levelNum) {
  const us = levelUnits(levelNum);
  return us.length > 0 && us.every((u) => isUnitMastered(u.id));
}
function markLevelMastered(levelNum) {
  for (const u of levelUnits(levelNum)) markUnitMastered(u.id);
}
function unmarkLevelMastered(levelNum) {
  for (const u of levelUnits(levelNum)) unmarkUnitMastered(u.id);
}
function saveCustomSentence({ en, arti, lessonId }) {
  const e = String(en || '').trim(), a = String(arti || '').trim();
  if (!e || !a) return null;
  const t = today();
  return Store.put('cards', 'k_' + uid(), {
    src: 'kalimat', unit: null, lesson: lessonId || null, kind: 'kalimat',
    en: e, arti: a, ex: '', exArti: '', type: 'kalimat',
    box: 0, intro: t, due: t, right: 0, wrong: 0, added: t,
  });
}
function currentUnitId() {
  if (!ORDER.length) return null;
  for (let i = Math.max(0, ORDER.indexOf(settings().startUnit)); i < ORDER.length; i++) {
    const s = unitStats(ORDER[i]);
    if (s.introduced < s.total) return ORDER[i];
  }
  return ORDER[ORDER.length - 1];
}
function startUnitNow(unitId) {
  if (!UNITS.has(unitId)) return;
  setSettings({ startUnit: unitId });
  toast(`Kartu baru sekarang diambil dari ${UNITS.get(unitId).title}.`);
  render();
}

/* ---------- kartu & jadwal ulang ---------- */
// Tunggu sinkron pertama sebentar supaya HP yang baru dibuka tidak mengenalkan kartu yang sudah dikenalkan HP lain.
const queueReady = () => storeReady && !(Store.sync.key() && navigator.onLine && !syncedOnce && performance.now() - T0 < 9000);
function ensureTodayNew() {
  if (!queueReady()) return;
  const t = today(), s = settings();
  const all = Store.all('cards');
  let need = s.newPerDay - all.filter((c) => c.intro === t && !c.mastered && c.src !== 'kalimat').length;
  if (need <= 0) return;
  // kartu buatan sendiri didahulukan
  const fresh = all.filter((c) => !c.intro && !c.mastered && c.src !== 'course').sort((a, b) => String(a.added).localeCompare(String(b.added)) || a._t - b._t);
  for (const c of fresh) { if (need <= 0) break; Store.patch('cards', c.id, { intro: t, due: t, box: 0 }); need--; }
  if (need <= 0 || !ORDER.length) return;
  for (let i = Math.max(0, ORDER.indexOf(s.startUnit)); i < ORDER.length && need > 0; i++) {
    for (const it of unitItems(UNITS.get(ORDER[i]))) {
      if (need <= 0) break;
      const cur = Store.get('cards', it.id);
      if (cur?.intro || cur?.mastered) continue;
      Store.put('cards', it.id, { src: 'course', unit: it.unit, kind: it.kind, en: it.en, arti: it.arti, ex: it.ex, exArti: it.exArti, type: it.type, box: 0, intro: t, due: t, right: 0, wrong: 0, added: t });
      need--;
    }
  }
}
const dueCards = () => { const t = today(); return Store.all('cards').filter((c) => c.intro && !c.mastered && c.due && c.due <= t); };
const guessType = (en) => { const n = wordCount(en); return n >= 4 ? 'kalimat' : n >= 2 ? 'frasa' : 'kata'; };
function applyGrade(c, g) {
  const t = today();
  const p = {};
  if (g === 'right') { p.box = Math.min((c.box || 0) + 1, MAX_BOX); p.due = addDays(t, INTERVALS[p.box]); p.right = (c.right || 0) + 1; }
  else if (g === 'almost') { p.due = addDays(t, 1); }
  else { p.box = 0; p.due = addDays(t, 1); p.wrong = (c.wrong || 0) + 1; }
  Store.patch('cards', c.id, p);
}
const hasData = () => ['cards', 'eng', 'draw', 'cali'].some((c) => Store.all(c).length > 0);

/* ---------- suara ---------- */
let voice = null;
function pickVoice() {
  if (!('speechSynthesis' in window)) return;
  const vs = speechSynthesis.getVoices();
  voice = vs.find((v) => v.lang === 'en-AU') || vs.find((v) => v.lang === 'en-GB') || vs.find((v) => v.lang.startsWith('en')) || null;
}
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
function speak(text) {
  if (!('speechSynthesis' in window)) return toast('HP ini belum mendukung suara.');
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = voice?.lang || 'en-AU';
  if (voice) u.voice = voice;
  u.rate = 0.9;
  speechSynthesis.speak(u);
}
const spk = (text, cls = '') => `<button class="spk ${cls}" data-act="speak" data-text="${esc(text)}" aria-label="Dengarkan">${I('speaker')}</button>`;

/* ---------- UI kecil ---------- */
let toastT;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.remove('show');
  void t.offsetWidth;
  t.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('show'), 2800);
}
function confetti() {
  const box = document.createElement('div');
  box.className = 'confetti';
  const colors = ['#f7a8c4', '#e8779f', '#fcd3e1', '#ffc2d4', '#f8e08e', '#a8d8bf'];
  for (let i = 0; i < 46; i++) {
    const s = document.createElement('i');
    s.style.left = Math.random() * 100 + 'vw';
    s.style.animationDelay = Math.random() * 0.7 + 's';
    s.style.setProperty('--c', colors[i % colors.length]);
    s.style.setProperty('--dx', Math.random() * 140 - 70 + 'px');
    box.appendChild(s);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 4200);
}
function mascotLocal(mood = 'happy') {
  const eyes = {
    happy: '<path d="M37 66q7-8 14 0M69 66q7-8 14 0" stroke="#4a2a3d" stroke-width="4.5" fill="none" stroke-linecap="round"/>',
    normal: '<circle cx="44" cy="65" r="6" fill="#4a2a3d"/><circle cx="76" cy="65" r="6" fill="#4a2a3d"/><circle cx="46" cy="63" r="2" fill="#fff"/><circle cx="78" cy="63" r="2" fill="#fff"/>',
    love: '<path d="M44 72l-7-7a4.5 4.5 0 0 1 7-5.5a4.5 4.5 0 0 1 7 5.5z" fill="#e0679d"/><path d="M76 72l-7-7a4.5 4.5 0 0 1 7-5.5a4.5 4.5 0 0 1 7 5.5z" fill="#e0679d"/>',
    sleepy: '<path d="M37 66h14M69 66h14" stroke="#4a2a3d" stroke-width="4.5" stroke-linecap="round"/>',
  }[mood] || '';
  const mouth = mood === 'sleepy' ? '<ellipse cx="60" cy="82" rx="4" ry="3" fill="#4a2a3d"/>' : '<path d="M53 79q7 8 14 0" stroke="#4a2a3d" stroke-width="4" fill="none" stroke-linecap="round"/>';
  return `<svg viewBox="0 0 120 120" class="mascot-svg" aria-hidden="true">
    <g stroke="#4a2a3d" stroke-width="2.5">
      <ellipse cx="40" cy="30" rx="11" ry="25" transform="rotate(-14 40 30)" fill="#f7bfd2"/>
      <ellipse cx="80" cy="30" rx="11" ry="25" transform="rotate(14 80 30)" fill="#f7bfd2"/>
      <ellipse cx="60" cy="74" rx="46" ry="40" fill="#fff0f4"/>
    </g>
    <ellipse cx="40" cy="33" rx="4.5" ry="15" transform="rotate(-14 40 33)" fill="#fbd3e0"/>
    <ellipse cx="80" cy="33" rx="4.5" ry="15" transform="rotate(14 80 33)" fill="#fbd3e0"/>
    ${eyes}
    <ellipse cx="32" cy="80" rx="8" ry="4.5" fill="#f3a9c9" opacity=".9"/>
    <ellipse cx="88" cy="80" rx="8" ry="4.5" fill="#f3a9c9" opacity=".9"/>
    ${mouth}
  </svg>`;
}
const mascot = (mood = 'happy') => (window.Deco?.mascot ? window.Deco.mascot(mood) : mascotLocal(mood));
const ring = (pct) => `<div class="ring" style="--p:${pct}"><svg viewBox="0 0 36 36" aria-hidden="true">
  <circle class="ring-bg" cx="18" cy="18" r="15.9" fill="none" stroke="#fbdfea" stroke-width="3.4"/>
  <circle class="ring-fg" cx="18" cy="18" r="15.9" fill="none" stroke="#e27aa5" stroke-width="3.4" stroke-linecap="round" pathLength="100" stroke-dasharray="${pct} 100" transform="rotate(-90 18 18)"/>
  </svg><b>${pct}%</b></div>`;

/* ---------- overlay ---------- */
function openSheet(html, cls = '') {
  const o = $('#overlay');
  o.className = cls;
  o.innerHTML = `<div class="sheet">${html}</div>`;
  o.hidden = false;
  document.body.classList.add('noscroll');
  return o.firstElementChild;
}
function closeSheet() {
  const o = $('#overlay');
  if (o.hidden) return;
  o.hidden = true;
  o.innerHTML = '';
  o.className = '';
  document.body.classList.remove('noscroll');
  if (renderQueued && !Q) { renderQueued = false; render(); }
}

/* =========================================================
   VIEWS
   ========================================================= */
const VIEWS = {};

VIEWS.home = () => {
  const t = today(), s = settings();
  const st = streak('eng');
  const doneN = HABITS.filter((h) => isDone(t, h.k)).length;
  const due = dueCards();
  const newN = due.filter((c) => c.intro === t && !c.right && !c.wrong && !c.box).length;
  const eng = Store.get('eng', t);
  const mood = doneN === 3 ? 'love' : doneN ? 'happy' : new Date().getHours() >= 21 ? 'sleepy' : 'normal';
  const greet = doneN === 3 ? 'Semua beres hari ini. Bangga!' : doneN ? `Mantap, tinggal ${3 - doneN} lagi.` : 'Satu hal kecil dulu, yuk.';
  const start = idx().first;
  const left = diffDays(t, s.targetDate);
  const timePct = clamp(Math.round((diffDays(start, t) / Math.max(1, diffDays(start, s.targetDate))) * 100), 0, 100);
  const note = Store.all('eng').filter((e) => e.note).sort((a, b) => b.id.localeCompare(a.id))[0];
  const rewardPct = clamp(Math.round((st / s.rewardDays) * 100), 0, 100);
  const cards = Store.all('cards');
  const learned = cards.filter((c) => c.intro).length;
  const mastered = cards.filter((c) => c.mastered || c.box >= MASTERED).length;
  const tot = cards.reduce((a, c) => [a[0] + (c.right || 0), a[1] + (c.right || 0) + (c.wrong || 0)], [0, 0]);
  const acc = tot[1] ? Math.round((tot[0] / tot[1]) * 100) : 0;

  return `
  <header class="hero">
    <div class="mascot bob">${mascot(mood)}</div>
    <div class="hero-text">
      <p class="hero-date">${fmtDate(t)}</p>
      <h1 class="hero-title">${esc(s.homeTitle || 'arve lilaaa')}</h1>
      <p class="greet hand">${greet}</p>
    </div>
    <div class="hero-actions">${syncPill()}<button class="icon-btn" data-act="tab" data-tab="more" aria-label="Pengaturan">${I('gear')}</button></div>
    ${D('sprig', 'deco-sprig')}
  </header>

  <div class="home-grid">
    <div class="col col-a">
      <section class="card streak-card">
        <div class="streak-num"><b>${st}</b><span>hari beruntun<br>setoran Inggris</span>${I('flame', 'xl')}</div>
        <div class="weekgrid">
          <div class="wk-head"><span></span>${['S', 'S', 'R', 'K', 'J', 'S', 'M'].map((x) => `<i>${x}</i>`).join('')}</div>
          ${HABITS.map((h) => `<div class="wk-row"><span>${I(h.icon, 'sm')}</span>${weekDots(h.k)}</div>`).join('')}
        </div>
        <p class="tiny">${I('lifebuoy', 'sm')} Jatah libur minggu ini: <b>${freezeLeft('eng')}</b>. Bolos sehari tidak memutus streak.</p>
      </section>

      <section class="card setor-card">
        <h2>${I('couple')} Setoran Inggris</h2>
        ${eng?.done ? `<div class="done-pill">${I('check', 'sm')} Sudah setor hari ini, ${eng.right}/${eng.total} benar</div>` : ''}
        <p class="muted">${due.length ? `<b class="hl">${due.length} kartu</b> siap disetor (${newN} baru hari ini)` : learned ? 'Tidak ada kartu jatuh tempo. Bisa latihan acak.' : 'Kartu pertamamu akan muncul begitu kurikulum termuat.'}</p>
        <button class="btn big" data-act="quiz" data-mode="pacar">${I('couple')} Setoran ke ${esc(s.partner)}</button>
        <div class="row2">
          <button class="btn soft" data-act="study">${I('eye')} Hafalin dulu</button>
          <button class="btn soft" data-act="quiz" data-mode="mandiri">${I('user')} Mandiri</button>
        </div>
      </section>

      ${learnCard()}
      ${grammarTodayCard()}

      ${note ? `<section class="card note-card"><span class="stamp-big">${STAMP(note.stamp, 'DITERIMA')}</span><div><p class="tiny">Pesan dari ${esc(s.partner)} · ${fmtDate(note.id)}</p><p class="note hand">${esc(note.note)}</p></div></section>` : ''}
    </div>

    <div class="col col-b">
      <section class="habits">
        ${HABITS.map((h) => `<button class="habit ${isDone(t, h.k) ? 'ok' : ''}" data-act="tab" data-tab="${h.tab}">
          <span class="h-emo">${I(h.icon, 'lg')}</span><b>${h.short}</b><small>${isDone(t, h.k) ? 'Selesai' : 'Belum'}</small><em>${I('flame', 'sm')} ${streak(h.k)}</em></button>`).join('')}
      </section>

      ${backupPending ? `<section class="card backup-card"><h2>${I('download')} Backup harian siap</h2><p class="muted">Simpan salinan Excel data hari ini ke HP.</p><button class="btn" data-act="exportXlsx">${I('download')} Unduh backup</button></section>` : ''}

      <section class="card target-card">
        <div class="between"><h2>${I('target')} IELTS Band ${esc(s.targetBand)}</h2><span class="pill">${left >= 0 ? `${left} hari lagi` : 'Target lewat'}</span></div>
        <div class="bar"><i style="width:${timePct}%"></i></div>
        <p class="tiny">Target ${fmtDate(s.targetDate)} ${parse(s.targetDate).getFullYear()} · waktu berjalan ${timePct}%</p>
        <div class="stats">
          <div><b>${learned}</b><small>kartu</small></div>
          <div><b>${mastered}</b><small>dikuasai</small></div>
          <div><b>${acc}%</b><small>akurasi</small></div>
        </div>
      </section>

      <section class="card reward-card">
        <div class="between"><h2>${I('gift')} Hadiah</h2><span class="pill">${st}/${s.rewardDays} hari</span></div>
        <p class="hand reward-text">${esc(s.rewardText)}</p>
        <div class="bar pink"><i style="width:${rewardPct}%"></i></div>
        ${rewardPct >= 100 ? `<p class="tiny">${I('sparkle', 'sm')} Hadiah sudah bisa ditagih!</p>` : ''}
        ${D('bunch', 'deco-bunch')}
      </section>

      <section class="card heat-card">
        <h2>${I('calendar')} 12 minggu terakhir</h2>
        ${heatmap()}
        <div class="legend"><span>0</span><i class="l0"></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><span>3/3</span></div>
      </section>
    </div>
  </div>`;
};

function learnCard() {
  if (!CONTENT) return `<section class="card learn-card"><h2>${I('bookOpen')} Pelajaran</h2><p class="muted">Memuat kurikulum...</p></section>`;
  const id = currentUnitId();
  const u = id && UNITS.get(id);
  if (!u) return `<section class="card learn-card"><h2>${I('bookOpen')} Pelajaran</h2><p class="muted">Kurikulum belum termuat. Sambungkan ke internet sekali untuk mengunduhnya.</p></section>`;
  const s = unitStats(id);
  const pct = s.total ? Math.round((s.introduced / s.total) * 100) : 0;
  const lesson = Store.get('lessons', id);
  return `<section class="card learn-card">
    <div class="between"><h2>${I('bookOpen')} Pelajaran sekarang</h2><span class="pill">Level ${u.level} · ${esc(u.levelCode)}</span></div>
    <button class="learn-unit" data-act="openUnit" data-unit="${id}" data-utab="vocab">
      ${ring(pct)}
      <span><b>Unit ${Number(id.slice(-2))}: ${esc(u.title)}</b><small>${esc(u.titleEn)}</small>
      <em class="tiny">${I('pencil', 'sm')} ${esc(u.grammar?.title || '')}${lesson?.done ? ' · latihan selesai' : ''}</em></span>
    </button>
    <div class="row2">
      <button class="btn soft" data-act="openUnit" data-unit="${id}" data-utab="grammar">${I('bookOpen')} Grammar</button>
      <button class="btn soft" data-act="openUnit" data-unit="${id}" data-utab="practice">${I('pencil')} Latihan</button>
    </div>
  </section>`;
}
function grammarTodayCard() {
  const stages = CONTENT?.grammar?.stages || [];
  if (!stages.length || !GRAMMAR_ORDER.length) return '';
  const t = today();
  const startStage = settings().startStage || 'A';
  const stageOrder = ['A', 'B', 'C', 'D', 'E'];
  const startIdx = Math.max(0, stageOrder.indexOf(startStage));
  const doneRecs = Store.all('lessons').filter((l) => GRAMMAR_LESSONS.has(l.id) && l.done);
  const doneSet = new Set(doneRecs.map((l) => l.id));
  const lastDone = doneRecs.slice().sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')) || (b._t || 0) - (a._t || 0))[0] || null;
  const nextId = GRAMMAR_ORDER.find((id) => !doneSet.has(id) && stageOrder.indexOf(GRAMMAR_LESSONS.get(id).stage) >= startIdx)
    || GRAMMAR_ORDER.find((id) => !doneSet.has(id))
    || null;
  const daysSince = lastDone?.at ? diffDays(lastDone.at, t) : 99;
  const isReview = !!lastDone && (daysSince < 2 || !nextId);
  let targetId = nextId;
  if (isReview) {
    const pick = doneRecs.slice().sort((a, b) => (+a.best || 0) - (+b.best || 0) || String(a.at || '').localeCompare(String(b.at || '')))[0];
    targetId = pick?.id || lastDone.id;
  }
  const g = targetId && GRAMMAR_LESSONS.get(targetId);
  if (!g) return '';
  const num = Number(g.id.slice(1)) || 0;
  const rec = Store.get('lessons', g.id);
  const gtab = isReview ? 'practice' : 'lesson';
  return `<section class="card learn-card">
    <div class="between"><h2>${I('pencil')} Grammar hari ini</h2><span class="pill">Tahap ${esc(g.stage)}${g.cefr ? ` · ${esc(g.cefr)}` : ''}</span></div>
    <button class="learn-unit" data-act="openGrammar" data-g="${esc(g.id)}" data-gtab="${gtab}">
      ${ring(Math.round((doneSet.size / Math.max(1, GRAMMAR_ORDER.length)) * 100))}
      <span><b>${num}. ${esc(g.title)}</b><small>${esc(g.titleEn)}</small>
      <em class="tiny">${isReview ? `Ulangi latihan pelajaran sebelumnya${rec?.best ? ` (skor ${rec.best}%)` : ''}` : `Jalur Kalimat · ${doneSet.size}/${GRAMMAR_ORDER.length} selesai`}</em></span>
    </button>
    <div class="row2">
      <button class="btn soft" data-act="openGrammar" data-g="${esc(g.id)}" data-gtab="lesson">${I('bookOpen')} Baca konsep</button>
      <button class="btn soft" data-act="openGrammar" data-g="${esc(g.id)}" data-gtab="practice">${I('target')} ${isReview ? 'Ulangi latihan' : 'Latihan'}</button>
    </div>
  </section>`;
}
function weekDots(k) {
  const t = today(), m = mondayOf(t), start = idx().first;
  let h = '';
  for (let i = 0; i < 7; i++) {
    const d = addDays(m, i);
    const c = d > t ? 'fut' : isDone(d, k) ? 'on' : d === t ? 'now' : d < start ? 'fut' : 'off';
    h += `<i class="${c}"></i>`;
  }
  return h;
}
function heatmap() {
  const t = today(), start = addDays(mondayOf(t), -7 * 11);
  let cols = '';
  for (let w = 0; w < 12; w++) {
    let cells = '';
    for (let d = 0; d < 7; d++) {
      const day = addDays(start, w * 7 + d);
      if (day > t) { cells += '<i class="fut"></i>'; continue; }
      const n = HABITS.filter((h) => isDone(day, h.k)).length;
      cells += `<i class="l${n}${day === t ? ' now' : ''}" title="${fmtDate(day)}: ${n}/3"></i>`;
    }
    cols += `<div>${cells}</div>`;
  }
  return `<div class="heat">${cols}</div>`;
}

/* ---------- tab Belajar ---------- */
VIEWS.learn = () => (window.Learn ? window.Learn.view() : '<p class="empty">Memuat pelajaran...</p>');

/* ---------- tab Kartu ---------- */
VIEWS.cards = () => {
  const t = today(), all = Store.all('cards');
  const n = {
    all: all.filter((c) => c.intro || c.src !== 'course').length,
    today: all.filter((c) => c.intro === t && !c.mastered).length,
    learn: all.filter((c) => c.intro && !c.mastered && (c.box || 0) < MASTERED).length,
    mastered: all.filter((c) => c.mastered || c.box >= MASTERED).length,
    custom: all.filter((c) => c.src !== 'course').length,
  };
  const chip = (f, label) => `<button class="chip ${UI.filter === f ? 'sel' : ''}" data-act="filter" data-f="${f}">${label}</button>`;
  return `
  <header class="page-head"><h1>Kartu Hafalan</h1><p class="muted">${n.all} kartu · ${settings().newPerDay} kartu baru per hari</p></header>
  <div class="row3">
    <button class="btn" data-act="addWord">${I('plus')} Tambah</button>
    <button class="btn soft" data-act="bulk">${I('list')} Banyak</button>
    <button class="btn soft" data-act="study">${I('eye')} Hari ini</button>
  </div>
  <label class="search">${I('search')}<input type="search" placeholder="Cari kata atau arti" value="${esc(UI.q)}" data-input="search"></label>
  <div class="chips">${chip('all', `Semua ${n.all}`)}${chip('today', `Baru hari ini ${n.today}`)}${chip('learn', `Dipelajari ${n.learn}`)}${chip('mastered', `Dikuasai ${n.mastered}`)}${chip('custom', `Buatanku ${n.custom}`)}</div>
  <ul class="wordlist" id="wordlist">${cardListHTML()}</ul>
  <p class="tiny center">Titik level naik tiap jawaban benar. Makin tinggi, makin jarang muncul (1, 3, 7, 14, 30, 60 hari).</p>`;
};
function cardListHTML() {
  const t = today(), q = UI.q.trim().toLowerCase();
  let list = Store.all('cards').filter((c) => c.intro || c.src !== 'course');
  if (q) list = list.filter((c) => String(c.en).toLowerCase().includes(q) || String(c.arti).toLowerCase().includes(q));
  if (UI.filter === 'today') list = list.filter((c) => c.intro === t && !c.mastered);
  if (UI.filter === 'learn') list = list.filter((c) => c.intro && !c.mastered && (c.box || 0) < MASTERED);
  if (UI.filter === 'mastered') list = list.filter((c) => c.mastered || c.box >= MASTERED);
  if (UI.filter === 'custom') list = list.filter((c) => c.src !== 'course');
  list.sort((a, b) => String(b.intro || '9').localeCompare(String(a.intro || '9')) || (b._t || 0) - (a._t || 0));
  if (!list.length) return `<li class="empty">${q ? 'Tidak ada yang cocok.' : 'Belum ada kartu di sini. Kartu dari kurikulum muncul otomatis tiap hari.'}</li>`;
  return list.slice(0, 400).map((c) => {
    const due = c.mastered ? 'dikuasai' : !c.intro ? 'antre' : !c.due ? 'selesai' : c.due <= t ? 'hari ini' : `${diffDays(t, c.due)} hr lagi`;
    const lvl = Array.from({ length: MAX_BOX }, (_, i) => `<i class="${i < (c.box || 0) ? 'on' : ''}"></i>`).join('');
    return `<li class="word" data-act="editWord" data-id="${esc(c.id)}">
      <div class="w-main"><b>${esc(c.en)}</b> <span class="badge ${esc(c.type)}">${esc(c.type)}</span><br><span class="muted">${esc(c.arti)}</span></div>
      <div class="w-side">${spk(c.en)}<div class="lvl">${lvl}</div><small>${due}</small></div>
    </li>`;
  }).join('');
}
function wordForm(c) {
  if (c && c.src === 'course') return courseCardSheet(c);
  const e = !!c;
  c ||= { en: '', arti: '', ex: '', exArti: '', type: 'kata' };
  const opt = (v) => `<option value="${v}" ${c.type === v ? 'selected' : ''}>${v}</option>`;
  openSheet(`
  <form data-form="word" class="form">
    <h2>${e ? `${I('pencil')} Ubah kartu` : `${I('plus')} Tambah kartu`}</h2>
    <input type="hidden" name="id" value="${e ? esc(c.id) : ''}">
    <label>Bahasa Inggris<input name="en" required autocomplete="off" autocapitalize="off" value="${esc(c.en)}" placeholder="contoh: meticulous"></label>
    <label>Arti (Indonesia)<input name="arti" required autocomplete="off" value="${esc(c.arti)}" placeholder="contoh: sangat teliti"></label>
    <label>Jenis<select name="type">${opt('kata')}${opt('frasa')}${opt('kalimat')}</select></label>
    <label><span>Contoh kalimat <small>(opsional)</small></span><textarea name="ex" rows="2" autocapitalize="off">${esc(c.ex)}</textarea></label>
    <label><span>Terjemahan contoh <small>(opsional)</small></span><input name="exArti" value="${esc(c.exArti)}"></label>
    ${e ? `<p class="tiny">Level ${c.box || 0}/${MAX_BOX} · benar ${c.right || 0} · salah ${c.wrong || 0}</p>` : ''}
    <div class="row2"><button type="button" class="btn soft" data-act="close">Batal</button><button class="btn">${I('check')} Simpan</button></div>
    ${e ? `<div class="row2"><button type="button" class="btn ghost" data-act="resetWord" data-id="${esc(c.id)}">${I('reset')} Ulang dari nol</button><button type="button" class="btn danger" data-act="delWord" data-id="${esc(c.id)}">${I('trash')} Hapus</button></div>` : ''}
  </form>`);
  setTimeout(() => $('#overlay input[name=en]')?.focus(), 60);
}
function courseCardSheet(c) {
  const u = UNITS.get(c.unit);
  openSheet(`
  <div class="form card-detail">
    <div class="between"><h2>${esc(c.en)} ${spk(c.en)}</h2><button class="icon" data-act="close" aria-label="Tutup">${I('x')}</button></div>
    <p class="ans-id">${esc(c.arti)}</p>
    ${c.ex ? `<div class="ex">"${esc(c.ex)}" ${spk(c.ex)}${c.exArti ? `<small>${esc(c.exArti)}</small>` : ''}</div>` : ''}
    <p class="tiny">${u ? `Dari Level ${u.level}, Unit ${Number(u.id.slice(-2))}: ${esc(u.title)} · ` : ''}level ${c.box || 0}/${MAX_BOX} · benar ${c.right || 0} · salah ${c.wrong || 0}</p>
    <div class="row2">
      ${u ? `<button class="btn soft" data-act="openUnit" data-unit="${u.id}" data-utab="vocab">${I('bookOpen')} Lihat pelajaran</button>` : ''}
      <button class="btn ghost" data-act="resetWord" data-id="${esc(c.id)}">${I('reset')} Ulang dari nol</button>
    </div>
  </div>`);
}

/* ---------- tab Gambar ---------- */
VIEWS.draw = () => {
  const t = today();
  const todays = idx().draw.get(t) || [];
  return `
  <header class="page-head"><h1>Gambar</h1><p class="muted">${I('flame', 'sm')} ${streak('draw')} hari beruntun</p></header>
  <section class="card draw-card">
    <h2>Setor gambar hari ini ${todays.length ? `<span class="pill ok">${I('check', 'sm')} ${todays.length} disetor</span>` : ''}</h2>
    <form data-form="draw" class="form">
      <label class="upload"><input type="file" name="photo" accept="image/*" data-change="preview"><span id="prev">${I('camera', 'xl')}<br>Ketuk untuk pilih foto gambar</span></label>
      <div class="row2">
        <label>Durasi (menit)<input type="number" name="minutes" min="0" max="600" inputmode="numeric" placeholder="30"></label>
        <label>Topik<input name="note" placeholder="contoh: tangan, wajah"></label>
      </div>
      <button class="btn big">${I('upload')} Setor gambar</button>
    </form>
  </section>
  ${window.Gallery ? window.Gallery.section() : ''}`;
};

/* ---------- tab Latihan (kalistenik) ---------- */
VIEWS.cali = () => {
  const t = today();
  const items = idx().cali.get(t) || [];
  const pb = {};
  const hist = [];
  [...idx().cali.keys()].sort().reverse().forEach((d) => {
    const it = idx().cali.get(d);
    it.forEach((x) => { pb[x.name] = Math.max(pb[x.name] || 0, +x.reps || 0); });
    if (d !== t && hist.length < 14) hist.push({ d, it });
  });
  const fmtItems = (it) => it.map((x) => `${esc(x.name)} ${x.sets}×${x.reps}`).join(' · ');
  const P = presets();
  return `
  <header class="page-head"><h1>Kalistenik</h1><p class="muted">${I('flame', 'sm')} ${streak('cali')} hari beruntun</p></header>
  <section class="card">
    <h2>Hari ini ${items.length ? `<span class="pill ok">${I('check', 'sm')} selesai</span>` : ''}</h2>
    <div class="chips">${P.map((p) => `<button class="chip" data-act="pickEx" data-name="${esc(p)}">${esc(p)}</button>`).join('')}</div>
    <form data-form="cali" class="form">
      <label>Gerakan<input name="name" list="presets" required autocomplete="off" placeholder="pilih di atas atau ketik"></label>
      <datalist id="presets">${P.map((p) => `<option value="${esc(p)}">`).join('')}</datalist>
      <div class="row2">
        <label>Set<input type="number" name="sets" min="1" max="50" value="3" inputmode="numeric" required></label>
        <label>Repetisi / detik<input type="number" name="reps" min="1" max="9999" inputmode="numeric" required placeholder="12"></label>
      </div>
      <button class="btn big">${I('plus')} Catat</button>
    </form>
    ${items.length ? `<ul class="list">${items.map((x) => `<li><span><b>${esc(x.name)}</b> ${x.sets} × ${x.reps}${pb[x.name] === +x.reps ? ` ${I('medal', 'sm')}` : ''}</span><button class="x" data-act="delCali" data-id="${esc(x.id)}" aria-label="Hapus">${I('x', 'sm')}</button></li>`).join('')}</ul>` : ''}
  </section>
  ${Object.keys(pb).length ? `<section class="card"><h2>${I('trophy')} Rekor pribadi</h2><ul class="list">${Object.entries(pb).sort((a, b) => b[1] - a[1]).map(([nm, r]) => `<li><span>${esc(nm)}</span><b>${r}</b></li>`).join('')}</ul><p class="tiny">Repetisi terbanyak dalam satu set.</p></section>` : ''}
  <section class="card"><h2>${I('calendar')} Riwayat</h2>
    ${hist.length ? `<ul class="list hist">${hist.map((h) => `<li><small>${fmtDate(h.d)}</small><span>${fmtItems(h.it)}</span></li>`).join('')}</ul>` : '<p class="empty">Riwayat latihan akan muncul di sini.</p>'}
  </section>`;
};

/* ---------- tab Pengaturan ---------- */
VIEWS.more = () => {
  const s = settings();
  const sel = (v, l) => `<option value="${v}" ${s.direction === v ? 'selected' : ''}>${l}</option>`;
  const curLevel = UNITS.get(s.startUnit)?.level || 1;
  const lvOpts = (CONTENT?.levels?.length ? CONTENT.levels : [1, 2, 3, 4, 5].map((n) => ({ level: n, code: '', title: '' })))
    .map((L) => `<option value="${L.level}" ${L.level === curLevel ? 'selected' : ''}>Level ${L.level}${L.code ? ` · ${esc(L.code)} ${esc(L.title)}` : ''}</option>`).join('');
  const lastBk = Store.meta('lastBackup') || Store.meta('lastAutoBackup');
  return `
  <header class="page-head"><h1>Pengaturan</h1></header>
  ${syncCard()}
  ${notifyCard()}
  ${!isStandalone() ? `<section class="card install">
    <h2>${I('phone')} Pasang di HP</h2>
    ${installEvt ? `<button class="btn big" data-act="install">${I('download')} Pasang aplikasi</button>` : '<p class="muted"><b>Android (Chrome):</b> menu ⋮ lalu <i>Tambahkan ke layar utama</i>.<br><b>iPhone (Safari):</b> tombol Bagikan lalu <i>Tambah ke Layar Utama</i>.</p>'}
  </section>` : ''}
  <section class="card">
    <h2>${I('couple')} Profil &amp; target</h2>
    <form data-form="settings" class="form">
      <label>Judul di beranda<input name="homeTitle" value="${esc(s.homeTitle)}" maxlength="40"></label>
      <div class="row2">
        <label>Nama kamu<input name="me" value="${esc(s.me)}" required></label>
        <label>Nama pacar<input name="partner" value="${esc(s.partner)}" required></label>
      </div>
      <div class="row2">
        <label>Target band<input type="number" name="targetBand" min="1" max="9" step="0.5" value="${esc(s.targetBand)}"></label>
        <label>Tanggal target<input type="date" name="targetDate" value="${esc(s.targetDate)}"></label>
      </div>
      <div class="row2">
        <label>Kartu baru / hari<input type="number" name="newPerDay" min="0" max="50" value="${esc(s.newPerDay)}"></label>
        <label>Jatah libur / minggu<input type="number" name="freeze" min="0" max="3" value="${esc(s.freeze)}"></label>
      </div>
      <label>Mulai kurikulum dari<select name="startLevel">${lvOpts}</select></label>
      <p class="tiny">Unit tertentu bisa dipilih langsung di tab Belajar.</p>
      ${CONTENT?.placement ? `<button type="button" class="btn soft" data-act="openPlacement">${I('target')} ${s.placement ? 'Ulangi tes penempatan' : 'Ikuti tes penempatan'}</button>` : ''}
      <label>Arah kuis<select name="direction">${sel('mix', 'Campur')}${sel('id2en', 'Arti → Inggris')}${sel('en2id', 'Inggris → arti')}</select></label>
      <div class="row2">
        <label>Hadiah setelah (hari)<input type="number" name="rewardDays" min="1" max="365" value="${esc(s.rewardDays)}"></label>
        <label>Hadiahnya<input name="rewardText" value="${esc(s.rewardText)}"></label>
      </div>
      <button class="btn big">${I('check')} Simpan pengaturan</button>
    </form>
  </section>
  <section class="card backup-card">
    <h2>${I('download')} Backup Excel</h2>
    <p class="muted">Semua data (kartu, setoran, gambar, latihan, pengaturan) dalam satu file Excel. Bisa dibuka di Excel atau Google Sheets, dan dipulihkan kapan saja. Fotonya sendiri aman di cloud dan di HP.</p>
    <label class="toggle"><input type="checkbox" data-change="autoBackup" ${s.autoBackup ? 'checked' : ''}><span>Unduh backup otomatis tiap hari</span></label>
    <p class="tiny">Backup terakhir: ${lastBk ? fmtDate(lastBk) : 'belum pernah'}</p>
    <div class="row2">
      <button class="btn" data-act="exportXlsx">${I('download')} Unduh sekarang</button>
      <label class="btn soft filebtn">${I('upload')} Pulihkan<input type="file" accept=".xlsx,.json,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" data-change="import" hidden></label>
    </div>
  </section>
  <section class="card">
    <h2>${I('pin')} Cara pakai</h2>
    <ol class="howto">
      <li>Tiap hari ${s.newPerDay} kartu baru masuk otomatis dari kurikulum (tab <b>Belajar</b>). Baca grammar dan kosakatanya dulu.</li>
      <li>Siang: buka <b>Hafalin dulu</b>, dengarkan pengucapannya, lalu hafalkan.</li>
      <li>Malam: kasih HP ke ${esc(s.partner)} dan pilih <b>Setoran</b>. Dia cukup baca tulisan, buka jawaban, pilih Benar / Hampir / Salah, lalu kasih cap paraf.</li>
      <li>Yang salah muncul lagi besok. Yang benar muncul makin jarang.</li>
      <li>Setor juga foto gambar dan catat latihan. Semua tersinkron ke HP kalian berdua.</li>
    </ol>
  </section>
  <section class="card danger-zone">
    <h2>${I('alert')} Zona bahaya</h2>
    <p class="tiny">Menghapus data di HP ini saja. Kalau sinkron aktif, data akan diunduh lagi dari cloud.</p>
    <button class="btn danger" data-act="wipe">${I('trash')} Hapus data di HP ini</button>
  </section>
  <p class="tiny center">${APP_NAME}</p>`;
};

/* ---------- sinkron (UI) ---------- */
function syncPill() {
  const st = Store.sync.status();
  const label = { idle: 'tersimpan', syncing: 'sinkron', offline: 'offline', error: 'gagal', off: 'lokal' }[st] || st;
  const icon = st === 'error' ? 'alert' : st === 'syncing' ? 'repeat' : st === 'offline' ? 'moon' : 'check';
  return `<button class="sync-pill is-${st}" data-act="tab" data-tab="more" title="Status sinkron">${I(icon, 'sm')}<span>${label}</span></button>`;
}
function syncStatusText() {
  const st = Store.sync.status(), at = Store.sync.lastAt(), p = Store.photos.pending?.() || 0;
  const when = at ? new Date(at).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
  const m = {
    off: 'Belum aktif. Data hanya ada di HP ini.',
    idle: `Tersinkron${when ? ` (${when})` : ''}.`,
    syncing: 'Sedang menyinkronkan...',
    offline: 'Sedang offline. Perubahan disimpan di HP dan dikirim otomatis saat online.',
    error: 'Gagal sinkron. Akan dicoba lagi otomatis.',
  }[st] || '';
  return esc(m + (p ? ` ${p} foto menunggu diunggah.` : ''));
}
function updateSyncPill() {
  const el = $('.sync-pill');
  if (el) el.outerHTML = syncPill();
  const ss = $('.sync-status');
  if (ss) ss.innerHTML = syncStatusText();
}
const joinForm = () => `<form data-form="join" class="form join-form">
  <label>Punya kode dari HP lain?<input name="key" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX" required></label>
  <button class="btn soft">${I('couple')} Gabung</button></form>`;
function syncCard() {
  const key = Store.sync.key(), s = settings();
  if (!key) return `<section class="card sync-card">
    <h2>${I('repeat')} Sinkron antar HP</h2>
    <p class="muted">Simpan data di cloud supaya bisa dibuka dari HP kamu dan HP ${esc(s.partner)}. Tanpa akun, cukup satu kode rahasia.</p>
    <p class="sync-status">${syncStatusText()}</p>
    <button class="btn big" data-act="syncCreate">${I('sparkle')} Aktifkan sinkron</button>
    ${joinForm()}
  </section>`;
  return `<section class="card sync-card">
    <h2>${I('repeat')} Sinkron antar HP</h2>
    <p class="muted">Kode ruang kalian. Buka linknya di HP lain untuk menghubungkan. Jangan dibagikan ke orang lain.</p>
    <div class="sync-key">${esc(Store.sync.pretty(key))}</div>
    <p class="sync-status">${syncStatusText()}</p>
    <div class="row2">
      <button class="btn" data-act="syncShare">${I('upload')} Bagikan link</button>
      <button class="btn soft" data-act="syncNow">${I('repeat')} Sinkron sekarang</button>
    </div>
    <details class="join-other"><summary>Gabung ke ruang lain</summary>${joinForm()}</details>
    <button class="btn ghost" data-act="syncLeave">Lepaskan HP ini dari ruang</button>
  </section>`;
}
const normKey = (k) => String(k || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
function readJoinHash() {
  const m = location.hash.match(/gabung=([A-Za-z0-9-]+)/);
  if (!m) return null;
  history.replaceState(null, '', location.pathname + location.search);
  return normKey(m[1]);
}
function offerJoin(k) {
  if (!k) return;
  if (Store.sync.key() === k) return toast('HP ini sudah terhubung ke ruang itu.');
  pendingJoin = k;
  openSheet(`<div class="form join-sheet">
    <div class="mascot bob big">${mascot('love')}</div>
    <h2>Hubungkan HP ini?</h2>
    <p class="muted">Kamu membuka link ruang <b class="key-inline">${esc(Store.sync.pretty(k))}</b>. Data di HP ini akan digabung dengan data di ruang itu, lalu tersinkron otomatis.</p>
    <button class="btn big" data-act="joinDo">${I('couple')} Hubungkan</button>
    <button class="btn ghost" data-act="joinCancel">Nanti saja</button>
  </div>`);
}
async function doJoin(k) {
  toast('Menghubungkan...');
  try {
    await Store.sync.join(k);
    pendingJoin = null;
    syncedOnce = true;
    closeSheet();
    render();
    confetti();
    toast('Terhubung! Data sudah tersinkron.');
  } catch (e) {
    toast(e?.message === 'not_found' ? 'Kode tidak ditemukan. Cek lagi ya.' : 'Gagal terhubung. Pastikan ada internet.');
  }
}
let creating = false;
async function maybeAutoCreate() {
  if (creating || Store.sync.key() || pendingJoin || !navigator.onLine || !hasData()) return;
  creating = true;
  try { await Store.sync.create(); syncedOnce = true; } catch (e) { /* dicoba lagi nanti */ }
  creating = false;
  updateSyncPill();
}

function notifyCard() {
  const s = settings();
  const supported = typeof Notification !== 'undefined';
  const perm = supported ? Notification.permission : 'unsupported';
  const hour = Number.isInteger(+s.notifyHour) ? +s.notifyHour : 19;
  const hrs = Array.from({ length: 17 }, (_, i) => i + 6)
    .map((h) => `<option value="${h}" ${h === hour ? 'selected' : ''}>${String(h).padStart(2, '0')}:00</option>`).join('');
  const status = !supported
    ? 'Browser ini belum mendukung notifikasi. Di iPhone, pasang dulu ke Layar Utama lewat Safari.'
    : perm === 'denied'
      ? 'Izin notifikasi diblokir browser. Aktifkan lagi dari pengaturan situs browser.'
      : s.notify && perm === 'granted'
        ? `Aktif — pengingat harian mulai jam ${String(hour).padStart(2, '0')}:00 jika belum setor.`
        : 'Aktifkan supaya Sakuradaily bisa mengingatkan setoran Inggris & Jalur Kalimat.';
  return `<section class="card">
    <h2>${I('sparkle')} Notifikasi pengingat</h2>
    <p class="tiny">${status}</p>
    ${supported ? `
      <label class="toggle"><input type="checkbox" data-change="notify" ${s.notify && perm === 'granted' ? 'checked' : ''} ${perm === 'denied' ? 'disabled' : ''}><span>Aktifkan pengingat harian</span></label>
      <div class="row2" style="margin-top:10px;align-items:end">
        <label class="tiny">Mulai jam<select data-change="notifyHour">${hrs}</select></label>
        <button type="button" class="btn soft" data-act="testNotify">${I('sparkle')} Tes notif</button>
      </div>` : ''}
  </section>`;
}

async function sendNotification(title, body, tag = 'sakuradaily-reminder') {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
  const opts = { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag };
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && reg.showNotification) { await reg.showNotification(title, opts); return true; }
    }
  } catch (e) {}
  try { new Notification(title, opts); return true; } catch (e) { return false; }
}

function checkDailyReminder() {
  const s = settings(), t = today();
  if (!s.notify || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  if (Store.meta('lastNotify') === t) return;
  const hour = Number.isInteger(+s.notifyHour) ? +s.notifyHour : 19;
  if (new Date().getHours() < hour) return;
  if (Store.get('eng', t)) return; // sudah setoran hari ini
  const due = dueCards().length;
  const body = due
    ? `Ada ${due} kartu setoran & latihan Jalur Kalimat yang menunggumu hari ini!`
    : `Yuk lanjutkan latihan Jalur Kalimat dan catatan harianmu bareng ${s.partner}!`;
  sendNotification(`${APP_NAME} — waktunya setoran`, body, `sakuradaily-${t}`).then((ok) => {
    if (ok) Store.meta('lastNotify', t);
  });
}

/* ---------- backup Excel ---------- */
async function exportXlsx(auto) {
  try {
    const blob = await Backup.toXlsx(Store.exportAll());
    Backup.download(blob, Backup.filename(today()));
    Store.meta(auto ? 'lastAutoBackup' : 'lastBackup', today());
    if (auto) Store.meta('lastBackup', today());
    backupPending = false;
    toast(auto ? 'Backup harian tersimpan di folder Unduhan.' : 'Backup Excel diunduh.');
  } catch (e) {
    toast('Gagal membuat backup.');
  }
}
function dailyBackup() {
  const s = settings(), t = today();
  if (!s.autoBackup || Store.meta('lastAutoBackup') === t || !hasData() || !window.Backup) return;
  if (isIOS()) { backupPending = true; if (UI.tab === 'home' && $('#overlay').hidden) render(); return; }
  exportXlsx(true);
}
async function importFile(file) {
  let res;
  try { res = await Backup.fromFile(file); } catch (e) { return toast('File backup tidak dikenali.'); }
  const d = res.data || {};
  const cnt = (k) => (Array.isArray(d[k]) ? d[k].length : 0);
  pendingImport = res;
  openSheet(`<div class="form">
    <h2>${I('upload')} Pulihkan backup</h2>
    <p class="muted">File berisi ${cnt('cards')} kartu, ${cnt('eng')} setoran, ${cnt('draw')} gambar, dan ${cnt('cali')} catatan latihan${d.exportedAt ? ` (dibuat ${esc(String(d.exportedAt).slice(0, 10))})` : ''}.</p>
    <button class="btn big" data-act="importDo" data-mode="merge">${I('check')} Gabungkan dengan data sekarang</button>
    <p class="tiny">Disarankan. Kalau ada data yang sama, yang paling baru yang dipakai.</p>
    <button class="btn danger" data-act="importDo" data-mode="replace">${I('alert')} Ganti semua data</button>
    <button class="btn ghost" data-act="close">Batal</button>
  </div>`);
}

/* ---------- pasang sebagai aplikasi (PWA) ---------- */
let installEvt = null;
const INSTALL_KEY = 'lavendaily:install-later';
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const installSnoozed = () => { const v = localStorage.getItem(INSTALL_KEY); return !!v && diffDays(v, today()) < 3; };
function maybeOfferInstall() {
  if (isStandalone() || installSnoozed() || !$('#overlay').hidden || $('#splash')) return;
  if (installEvt) installSheet('native');
  else if (isIOS()) installSheet('ios');
}
function installSheet(kind) {
  openSheet(`<div class="install-sheet">
    <div class="mascot bob big">${mascot('happy')}</div>
    <h2>Pasang ${APP_NAME} di HP</h2>
    <p class="muted">Biar bisa dibuka langsung dari layar utama, tampil layar penuh, dan tetap jalan tanpa internet.</p>
    ${kind === 'native'
      ? `<button class="btn big" data-act="install">${I('download')} Pasang sekarang</button>`
      : `<ol class="ios-steps">
          <li><span>Ketuk tombol <b>Bagikan</b> ${I('upload', 'sm')} di bawah layar</span></li>
          <li><span>Geser ke bawah, pilih <b>Tambah ke Layar Utama</b> ${I('plus', 'sm')}</span></li>
          <li><span>Ketuk <b>Tambah</b> di pojok kanan atas</span></li>
        </ol>
        <p class="tiny">iPhone tidak mengizinkan pasang otomatis, jadi pakai 3 langkah ini. Buka lewat Safari, bukan dari dalam WhatsApp atau Instagram.</p>`}
    <button class="btn ghost" data-act="installLater">Nanti saja</button>
  </div>`);
}
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installEvt = e;
  if (UI.tab === 'more') render();
  setTimeout(maybeOfferInstall, 600);
});
window.addEventListener('appinstalled', () => {
  installEvt = null;
  localStorage.removeItem(INSTALL_KEY);
  if ($('.install-sheet')) closeSheet();
  render();
  toast('Terpasang! Buka dari layar utama.');
});

/* =========================================================
   SETORAN (kuis)
   ========================================================= */
let Q = null;
function pickDir(c) {
  if (c.type === 'kalimat') return 'id2en';
  const d = settings().direction;
  return d === 'mix' ? (Math.random() < 0.5 ? 'id2en' : 'en2id') : d;
}
function startQuiz(mode, ids) {
  ensureTodayNew();
  let pool, practice = false;
  if (ids?.length) {
    pool = ids.map((id) => Store.get('cards', id)).filter(Boolean);
    practice = true;
  } else {
    pool = dueCards();
    if (!pool.length) {
      const known = Store.all('cards').filter((c) => c.intro && !c.mastered);
      if (!known.length) { toast('Belum ada kartu. Buka tab Belajar dulu ya.'); go('learn'); return; }
      pool = shuffle(known).slice(0, 15);
      practice = true;
    }
  }
  if (!pool.length) return toast('Tidak ada kartu untuk dilatih.');
  Q = { mode, practice, cards: shuffle(pool).map((c) => ({ id: c.id, dir: pickDir(c), retry: false })), i: 0, right: 0, wrong: 0, almost: 0, total: pool.length, wrongIds: [], revealed: false, done: false, stamp: 'heart' };
  openSheet('', 'full');
  renderQuiz();
}
function renderQuiz() {
  const sheet = $('#overlay .sheet');
  if (!Q || !sheet) return;
  if (Q.done) { sheet.innerHTML = quizSummary(); return; }
  const card = Q.cards[Q.i];
  const c = Store.get('cards', card.id);
  if (!c) { Q.i++; if (Q.i >= Q.cards.length) Q.done = true; return renderQuiz(); }
  const s = settings(), pacar = Q.mode === 'pacar', isSent = c.type === 'kalimat';
  const pct = Math.round((Q.i / Q.cards.length) * 100);
  let say, prompt;
  if (card.dir === 'id2en') {
    say = pacar ? `Tanya ke ${esc(s.me)}: <b>"${isSent ? 'Bahasa Inggrisnya kalimat ini apa?' : 'Bahasa Inggrisnya apa?'}"</b>` : 'Ucapkan bahasa Inggrisnya keras-keras.';
    prompt = `<div class="prompt id">${esc(c.arti)}</div>`;
  } else {
    say = pacar ? 'Tunjukkan layar atau tekan tombol suara, lalu tanya: <b>"Artinya apa?"</b>' : 'Apa artinya? Jawab dulu sebelum dibuka.';
    prompt = `<div class="prompt en">${esc(c.en)} ${spk(c.en, 'lg')}</div>`;
  }
  const hint = !pacar ? 'Jujur sama diri sendiri, ya.'
    : card.dir === 'en2id' ? '<b>Benar</b> kalau artinya mirip, tidak harus sama persis.'
      : isSent ? '<b>Benar</b> kalau kalimatnya sama. Beda 1–2 kata kecil, pilih <b>Hampir</b>.'
        : '<b>Benar</b> kalau ucapannya mirip tulisan di atas. Tekan tombol suara untuk dengar cara baca yang benar.';
  sheet.innerHTML = `
  <div class="quiz">
    <div class="quiz-top">
      <button class="icon" data-act="quitQuiz" aria-label="Tutup">${I('x')}</button>
      <div class="bar"><i style="width:${pct}%"></i></div>
      <span class="count">${Q.i + 1}/${Q.cards.length}</span>
    </div>
    <p class="quiz-mode">${pacar ? `${I('couple', 'sm')} Setoran ke ${esc(s.partner)}` : `${I('user', 'sm')} Mandiri`}${Q.practice ? ` · ${I('dice', 'sm')} latihan` : ''}${card.retry ? ` · ${I('repeat', 'sm')} ulangi` : ''}</p>
    <div class="flash ${Q.revealed ? 'open' : ''}">
      <p class="say">${say}</p>
      ${prompt}
      ${Q.revealed ? `
      <div class="answer">
        <p class="tiny">Jawaban yang benar</p>
        <div class="ans-en">${esc(c.en)} ${spk(c.en)}</div>
        <div class="ans-id">${esc(c.arti)}</div>
        ${c.ex ? `<div class="ex">"${esc(c.ex)}" ${spk(c.ex)}${c.exArti ? `<small>${esc(c.exArti)}</small>` : ''}</div>` : ''}
        <p class="hint">${hint}</p>
      </div>` : `<button class="btn big reveal" data-act="reveal">${I('eye')} Lihat jawaban</button>`}
    </div>
    ${Q.revealed ? `<div class="grade">
      <button class="g wrong" data-act="grade" data-g="wrong">${I('x', 'lg')}<span>Salah</span></button>
      <button class="g almost" data-act="grade" data-g="almost">${I('tilde', 'lg')}<span>Hampir</span></button>
      <button class="g right" data-act="grade" data-g="right">${I('check', 'lg')}<span>Benar</span></button>
    </div>` : ''}
  </div>`;
}
function grade(g) {
  const card = Q.cards[Q.i];
  const c = Store.get('cards', card.id);
  if (c && !card.retry) {
    if (!Q.practice) applyGrade(c, g);
    Q[g]++;
    if (g !== 'right') { Q.wrongIds.push(c.id); Q.cards.push({ ...card, retry: true }); }
  }
  Q.i++;
  Q.revealed = false;
  if (Q.i >= Q.cards.length) Q.done = true;
  renderQuiz();
}
function quizSummary() {
  const s = settings(), pct = Q.total ? Math.round((Q.right / Q.total) * 100) : 0;
  const title = pct >= 90 ? 'Sempurna!' : pct >= 70 ? 'Hebat banget!' : pct >= 50 ? 'Lumayan, besok lebih baik.' : 'Gapapa, yang salah muncul lagi besok.';
  const wrong = Q.wrongIds.map((id) => Store.get('cards', id)).filter(Boolean);
  return `
  <div class="quiz summary">
    <div class="mascot bob big">${mascot(pct >= 70 ? 'love' : 'happy')}</div>
    <h2>${title}</h2>
    <div class="score"><b>${Q.right}</b><span>/${Q.total} benar</span></div>
    <div class="chips center"><span class="chip">${I('check', 'sm')} ${Q.right}</span><span class="chip">${I('tilde', 'sm')} ${Q.almost}</span><span class="chip">${I('x', 'sm')} ${Q.wrong}</span></div>
    ${wrong.length ? `<div class="card soft-card"><p class="tiny">Perlu diulang besok:</p><ul class="list">${wrong.map((c) => `<li><span><b>${esc(c.en)}</b> — ${esc(c.arti)}</span>${spk(c.en)}</li>`).join('')}</ul></div>` : ''}
    ${Q.mode === 'pacar' ? `
      <h3>Paraf dari ${esc(s.partner)}</h3>
      <p class="tiny">Pilih cap stempelnya</p>
      <div class="stamps">${KINDS().map((k) => `<button class="stamp ${k === Q.stamp ? 'sel' : ''}" data-act="stamp" data-s="${k}" aria-label="${k}">${STAMP(k, 'DITERIMA')}</button>`).join('')}</div>
      <textarea id="qnote" class="hand" rows="2" maxlength="200" placeholder="Tulis pesan semangat untuk ${esc(s.me)} (opsional)"></textarea>
      <button class="btn big" data-act="saveQuiz">${I('pencil')} Paraf &amp; simpan</button>`
    : `<button class="btn big" data-act="saveQuiz">${I('check')} Simpan setoran</button>`}
  </div>`;
}
function saveQuiz() {
  const t = today(), prev = Store.get('eng', t) || {};
  const note = $('#qnote')?.value.trim();
  Store.put('eng', t, {
    done: true,
    mode: prev.mode === 'pacar' ? 'pacar' : Q.mode,
    right: (prev.right || 0) + Q.right,
    wrong: (prev.wrong || 0) + Q.wrong,
    almost: (prev.almost || 0) + Q.almost,
    total: (prev.total || 0) + Q.total,
    stamp: Q.mode === 'pacar' ? Q.stamp : prev.stamp || null,
    note: note || prev.note || '',
  });
  Q = null;
  closeSheet();
  UI.tab = 'home';
  render();
  confetti();
  toast('Setoran tersimpan.');
}
function studySheet(ids) {
  ensureTodayNew();
  const t = today();
  const custom = Array.isArray(ids) && ids.length;
  const list = custom ? ids.map((id) => Store.get('cards', id)).filter(Boolean)
    : dueCards().sort((a, b) => (a.intro === t ? 0 : 1) - (b.intro === t ? 0 : 1));
  openSheet(`
  <div class="study">
    <div class="between"><h2>${I('bookOpen')} ${custom ? 'Hafalkan kartu ini' : 'Hafalan hari ini'}</h2><button class="icon" data-act="close" aria-label="Tutup">${I('x')}</button></div>
    <p class="muted">${list.length} kartu · ketuk ikon suara untuk dengar pengucapan</p>
    ${list.length ? `<ul class="study-list">${list.map((c) => `<li>
      <div class="between"><b class="en">${esc(c.en)}</b>${spk(c.en)}</div>
      <div class="id">${esc(c.arti)} ${c.intro === t && !c.box && !c.right && !c.wrong ? '<span class="badge new">baru</span>' : ''}</div>
      ${c.ex ? `<div class="ex">"${esc(c.ex)}" ${spk(c.ex)}${c.exArti ? `<small>${esc(c.exArti)}</small>` : ''}</div>` : ''}
    </li>`).join('')}</ul>` : '<p class="empty">Tidak ada hafalan jatuh tempo hari ini.</p>'}
    ${custom ? `<button class="btn big" data-act="practiceIds" data-ids="${esc(list.map((c) => c.id).join(','))}">${I('user')} Latihan kartu ini</button>`
      : `<button class="btn big" data-act="quiz" data-mode="pacar">${I('couple')} Siap setoran</button>`}
  </div>`);
}

/* =========================================================
   AKSI
   ========================================================= */
const ACTIONS = {
  tab: (el) => go(el.dataset.tab),
  close: closeSheet,
  speak: (el) => speak(el.dataset.text),
  quiz: (el) => { closeSheet(); startQuiz(el.dataset.mode); },
  practiceIds: (el) => { closeSheet(); startQuiz('mandiri', el.dataset.ids.split(',').filter(Boolean)); },
  study: () => studySheet(),
  openUnit: (el) => { closeSheet(); go('learn', { unit: el.dataset.unit, tab: el.dataset.utab }); },
  openGrammar: (el) => { closeSheet(); go('learn', { grammar: el.dataset.g, tab: el.dataset.gtab }); },
  openPlacement: () => { closeSheet(); go('learn', { placement: true }); },
  reveal: () => {
    Q.revealed = true;
    renderQuiz();
    const c = Store.get('cards', Q.cards[Q.i].id);
    if (Q.mode === 'pacar' && Q.cards[Q.i].dir === 'id2en' && c) speak(c.en);
  },
  grade: (el) => grade(el.dataset.g),
  stamp: (el) => { Q.stamp = el.dataset.s; document.querySelectorAll('.stamp').forEach((b) => b.classList.toggle('sel', b === el)); },
  saveQuiz,
  quitQuiz: () => {
    if (Q && !Q.done && Q.i > 0 && !confirm('Setoran belum selesai. Keluar sekarang?\n(Nilai kartu yang sudah dijawab tetap tersimpan)')) return;
    if (Q?.done) return saveQuiz();
    Q = null;
    closeSheet();
    render();
  },
  filter: (el) => { UI.filter = el.dataset.f; render(); },
  addWord: () => wordForm(),
  editWord: (el) => wordForm(Store.get('cards', el.dataset.id)),
  delWord: (el) => {
    if (!confirm('Hapus kartu ini?')) return;
    Store.del('cards', el.dataset.id);
    closeSheet(); render(); toast('Kartu dihapus.');
  },
  resetWord: (el) => {
    const c = Store.get('cards', el.dataset.id);
    if (!c) return;
    Store.patch('cards', c.id, { box: 0, due: today(), intro: c.intro || today(), right: 0, wrong: 0, mastered: false });
    closeSheet(); render(); toast('Kartu diulang dari nol.');
  },
  bulk: () => openSheet(`
    <form data-form="bulk" class="form">
      <h2>${I('list')} Tambah banyak sekaligus</h2>
      <p class="muted">Satu baris satu kartu. Format:<br><code>inggris | arti | contoh kalimat (opsional)</code></p>
      <textarea name="text" rows="9" autocapitalize="off" placeholder="meticulous | sangat teliti | She is meticulous about her work.&#10;commute | perjalanan pulang-pergi kerja&#10;It depends on the situation. | Tergantung situasinya."></textarea>
      <div class="row2"><button type="button" class="btn soft" data-act="close">Batal</button><button class="btn">${I('plus')} Tambahkan</button></div>
    </form>`),
  pickEx: (el) => { $('form[data-form=cali] [name=name]').value = el.dataset.name; $('form[data-form=cali] [name=reps]').focus(); },
  delCali: (el) => { Store.del('cali', el.dataset.id); render(); },
  install: async () => {
    if (!installEvt) return;
    const e = installEvt;
    installEvt = null;
    e.prompt();
    const { outcome } = await e.userChoice;
    if (outcome !== 'accepted') localStorage.setItem(INSTALL_KEY, today());
    if ($('.install-sheet')) closeSheet();
    render();
  },
  installLater: () => { localStorage.setItem(INSTALL_KEY, today()); closeSheet(); },
  exportXlsx: () => exportXlsx(false),
  testNotify: async () => {
    if (typeof Notification === 'undefined') return toast('Browser ini belum mendukung notifikasi.');
    let perm = Notification.permission;
    if (perm === 'default') perm = await Notification.requestPermission();
    if (perm !== 'granted') return toast('Izin notifikasi belum diizinkan.');
    const ok = await sendNotification(`${APP_NAME}`, 'Halo! Notifikasi pengingat harian sudah aktif.', 'sakuradaily-test');
    toast(ok ? 'Notifikasi tes dikirim!' : 'Gagal menampilkan notifikasi.');
    render();
  },
  importDo: async (el) => {
    const res = pendingImport;
    if (!res) return;
    if (el.dataset.mode === 'replace' && !confirm('Semua data di HP ini akan diganti dengan isi file. Lanjutkan?')) return;
    closeSheet();
    await Store.importAll(res.data, { mode: el.dataset.mode });
    for (const p of res.photos || []) { try { await Store.photos.put(p.id, p.full); } catch (e) { /* lewati foto rusak */ } }
    pendingImport = null;
    render();
    toast('Data berhasil dipulihkan.');
  },
  syncCreate: async () => {
    toast('Mengaktifkan sinkron...');
    try { await Store.sync.create(); syncedOnce = true; render(); toast('Sinkron aktif. Bagikan link ke HP lain.'); }
    catch (e) { toast('Gagal. Pastikan ada internet lalu coba lagi.'); }
  },
  syncNow: async () => { try { await Store.sync.now(); } catch (e) { /* status sudah diperbarui */ } updateSyncPill(); },
  syncShare: async () => {
    const url = Store.sync.link();
    const text = `Buka link ini untuk menghubungkan ${APP_NAME} di HP kamu.`;
    if (navigator.share) {
      try { await navigator.share({ title: APP_NAME, text, url }); return; } catch (e) { if (e?.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(url); toast('Link disalin. Kirim ke HP lain ya.'); }
    catch (e) { prompt('Salin link ini:', url); }
  },
  syncLeave: () => {
    if (!confirm('Lepaskan HP ini dari ruang sinkron? Data di HP ini tetap ada, tapi tidak tersinkron lagi.')) return;
    Store.sync.leave();
    render();
    toast('HP ini tidak lagi tersinkron.');
  },
  joinDo: () => pendingJoin && doJoin(pendingJoin),
  joinCancel: () => { pendingJoin = null; closeSheet(); maybeAutoCreate(); },
  wipe: async () => {
    if (!confirm('Hapus semua data di HP ini?')) return;
    if (prompt('Ketik HAPUS untuk konfirmasi') !== 'HAPUS') return;
    await Store.wipe();
    UI.tab = 'home';
    render();
    toast('Data di HP ini dihapus.');
  },
};

const FORMS = {
  word: (f, fd) => {
    const id = fd.get('id');
    const v = { en: fd.get('en').trim(), arti: fd.get('arti').trim(), ex: fd.get('ex').trim(), exArti: fd.get('exArti').trim(), type: fd.get('type') };
    if (!v.en || !v.arti) return;
    if (id) Store.patch('cards', id, v);
    else Store.put('cards', 'w_' + uid(), { ...v, src: 'custom', unit: null, kind: 'custom', box: 0, intro: null, due: null, right: 0, wrong: 0, added: today() });
    closeSheet(); render(); toast(id ? 'Tersimpan.' : 'Kartu ditambahkan, masuk antrean hafalan.');
  },
  bulk: (f, fd) => {
    const rows = fd.get('text').split('\n').map((l) => l.split(/\s*[|\t]\s*/)).filter((p) => p[0]?.trim() && p[1]?.trim());
    if (!rows.length) return toast('Format belum sesuai. Pakai: inggris | arti');
    for (const [en, arti, ex = '', exArti = ''] of rows) {
      Store.put('cards', 'w_' + uid(), { en: en.trim(), arti: arti.trim(), ex: ex.trim(), exArti: exArti.trim(), type: guessType(en), src: 'custom', unit: null, kind: 'custom', box: 0, intro: null, due: null, right: 0, wrong: 0, added: today() });
    }
    closeSheet(); render(); toast(`${rows.length} kartu ditambahkan.`);
  },
  draw: async (f, fd) => {
    const file = fd.get('photo'), minutes = +fd.get('minutes') || 0, note = fd.get('note').trim();
    if (!(file && file.size) && !minutes) return toast('Pilih foto atau isi durasi dulu.');
    const btn = f.querySelector('button');
    btn.disabled = true;
    btn.textContent = 'Menyimpan...';
    let photo = null;
    try { if (file && file.size) photo = await Store.photos.save(file); }
    catch (e) { render(); return toast('Gagal memproses foto.'); }
    Store.put('draw', 'd_' + uid(), { date: today(), minutes, note, photo });
    render(); confetti(); toast('Gambar disetor.');
  },
  cali: (f, fd) => {
    const name = fd.get('name').trim();
    if (!name) return;
    const first = !(idx().cali.get(today()) || []).length;
    Store.put('cali', 'k_' + uid(), { date: today(), name, sets: +fd.get('sets') || 1, reps: +fd.get('reps') || 0 });
    const P = presets();
    if (!P.some((p) => p.toLowerCase() === name.toLowerCase())) Store.put('presets', 'main', { list: [...P, name] });
    render();
    if (first) confetti();
    toast('Tercatat.');
  },
  settings: (f, fd) => {
    const s = settings();
    const p = {
      homeTitle: fd.get('homeTitle').trim() || 'arve lilaaa',
      me: fd.get('me').trim() || 'Aku',
      partner: fd.get('partner').trim() || 'Sayang',
      targetBand: +fd.get('targetBand') || 7,
      targetDate: fd.get('targetDate') || s.targetDate,
      newPerDay: clamp(+fd.get('newPerDay') || 0, 0, 50),
      freeze: clamp(+fd.get('freeze') || 0, 0, 3),
      direction: fd.get('direction'),
      rewardDays: clamp(+fd.get('rewardDays') || 30, 1, 365),
      rewardText: fd.get('rewardText').trim(),
    };
    const lv = +fd.get('startLevel');
    if (lv && lv !== (UNITS.get(s.startUnit)?.level || 1)) p.startUnit = `l${lv}u01`;
    setSettings(p);
    render();
    toast('Pengaturan tersimpan.');
  },
  join: (f, fd) => {
    const k = normKey(fd.get('key'));
    if (k.length !== 16) return toast('Kode harus 16 huruf/angka.');
    doJoin(k);
  },
};

const CHANGES = {
  preview: (el) => {
    const f = el.files[0], p = $('#prev');
    if (f && p) p.innerHTML = `<img src="${URL.createObjectURL(f)}" alt="">`;
  },
  autoBackup: (el) => { setSettings({ autoBackup: el.checked }); toast(el.checked ? 'Backup harian aktif.' : 'Backup harian dimatikan.'); },
  notify: async (el) => {
    if (!el.checked) { setSettings({ notify: false }); toast('Pengingat harian dimatikan.'); return render(); }
    if (typeof Notification === 'undefined') { el.checked = false; return toast('Browser belum mendukung notifikasi.'); }
    let perm = Notification.permission;
    if (perm === 'default') perm = await Notification.requestPermission();
    if (perm !== 'granted') { el.checked = false; setSettings({ notify: false }); toast('Izin notifikasi belum diizinkan.'); return render(); }
    setSettings({ notify: true });
    toast('Pengingat harian aktif!');
    await sendNotification(`${APP_NAME}`, 'Siap! Aku akan mengingatkanmu kalau setoran belum selesai.', 'sakuradaily-on');
    render();
  },
  notifyHour: (el) => { setSettings({ notifyHour: +el.value || 19 }); toast(`Jam pengingat diubah ke ${String(+el.value || 19).padStart(2, '0')}:00.`); render(); },
  import: (el) => { const f = el.files[0]; el.value = ''; if (f) importFile(f); },
};

/* ---------- event delegation ---------- */
const route = (attr, prefix) => (attr && attr.startsWith(prefix) ? attr.slice(prefix.length) : null);
document.addEventListener('click', (e) => {
  const o = $('#overlay');
  if (e.target === o && !o.classList.contains('full')) return closeSheet();
  const tabBtn = e.target.closest('#tabs [data-tab]');
  if (tabBtn) return go(tabBtn.dataset.tab);
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const a = el.dataset.act;
  let op;
  if ((op = route(a, 'ln.')) !== null) return window.Learn?.act(op, el, e);
  if ((op = route(a, 'gal.')) !== null) return window.Gallery?.act(op, el, e);
  if (ACTIONS[a]) { e.preventDefault(); ACTIONS[a](el, e); }
});
document.addEventListener('submit', (e) => {
  const f = e.target.closest('form[data-form]');
  if (!f) return;
  e.preventDefault();
  const n = f.dataset.form, fd = new FormData(f);
  let op;
  if ((op = route(n, 'ln.')) !== null) return window.Learn?.form?.(op, f, fd);
  if ((op = route(n, 'gal.')) !== null) return window.Gallery?.form?.(op, f, fd);
  FORMS[n]?.(f, fd);
});
document.addEventListener('change', (e) => {
  const el = e.target.closest('[data-change]');
  if (!el) return;
  const n = el.dataset.change;
  let op;
  if ((op = route(n, 'ln.')) !== null) return window.Learn?.change?.(op, el);
  if ((op = route(n, 'gal.')) !== null) return window.Gallery?.change?.(op, el);
  CHANGES[n]?.(el);
});
document.addEventListener('input', (e) => {
  const n = e.target.dataset?.input;
  if (!n) return;
  let op;
  if ((op = route(n, 'ln.')) !== null) return window.Learn?.input?.(op, e.target);
  if (n === 'search') { UI.q = e.target.value; const l = $('#wordlist'); if (l) l.innerHTML = cardListHTML(); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#overlay').hidden && !Q) closeSheet(); });
document.addEventListener('focusout', () => {
  if (!renderQueued) return;
  setTimeout(() => { if (renderQueued && $('#overlay').hidden && !isTyping()) { renderQueued = false; render(); } }, 50);
});

/* ---------- render ---------- */
const isTyping = () => { const a = document.activeElement; return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && $('#view').contains(a); };
function go(tab, params) {
  UI.tab = tab;
  if (tab === 'learn' && params?.unit && window.Learn?.openUnit) window.Learn.openUnit(params.unit, params.tab);
  else if (tab === 'learn' && params?.grammar && window.Learn?.openGrammar) window.Learn.openGrammar(params.grammar, params.tab);
  else if (tab === 'learn' && params?.placement && window.Learn?.openPlacement) window.Learn.openPlacement();
  else render();
  scrollTo(0, 0);
}
function render() {
  if (!storeReady) return;
  IDX = null;
  ensureTodayNew();
  IDX = null;
  const v = $('#view');
  const fresh = v.dataset.tab !== UI.tab;
  v.innerHTML = (VIEWS[UI.tab] || VIEWS.home)();
  if (fresh) {
    v.dataset.tab = UI.tab;
    v.className = `view-${UI.tab}`;
    void v.offsetWidth;
    v.classList.add('enter');
  }
  document.querySelectorAll('#tabs [data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === UI.tab));
  if (UI.tab === 'draw') window.Gallery?.hydrate?.(v);
}
function onStoreChange(ev) {
  IDX = null;
  if (!ev?.remote) { maybeAutoCreate(); return; }
  if (Q || !$('#overlay').hidden || isTyping()) { renderQueued = true; return; }
  render();
}
function hideSplash() {
  const el = $('#splash');
  if (!el) return;
  const wait = Math.max(0, 1100 - (performance.now() - T0));
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 700);
  }, wait);
}

/* ---------- API untuk modul lain ---------- */
window.App = {
  I, esc, speak, spk, toast, confetti, mascot, openSheet, closeSheet, render, go,
  today, addDays, diffDays, parse, fmtDate,
  get content() { return CONTENT; },
  unit: (id) => UNITS.get(id) || null,
  unitItems: (id) => unitItems(UNITS.get(id)),
  grammarLesson: (id) => GRAMMAR_LESSONS.get(id) || null,
  grammarOrder: () => GRAMMAR_ORDER.slice(),
  courseCardId, unitStats, startUnitNow, currentUnitId,
  isUnitMastered, isLevelMastered, markUnitMastered, unmarkUnitMastered, markLevelMastered, unmarkLevelMastered,
  saveCustomSentence,
  studyCards: (ids) => studySheet(ids),
  cardState: (id) => Store.get('cards', id),
  settings: () => Store.settings(),
  setSettings,
};

/* ---------- boot ---------- */
async function boot() {
  document.querySelectorAll('#tabs [data-ic]').forEach((s) => { s.outerHTML = I(s.dataset.ic); });
  const nb = $('.nb-mascot');
  if (nb) nb.innerHTML = mascot('happy');
  try { await Store.ready; } catch (e) { console.error(e); }
  storeReady = true;
  const joinKey = readJoinHash();
  if (joinKey) pendingJoin = joinKey;
  const contentLoad = loadContent().then(() => render());
  await Promise.race([contentLoad, new Promise((r) => setTimeout(r, 2500))]);
  render();
  hideSplash();
  Store.on('change', onStoreChange);
  Store.on('status', (st) => {
    updateSyncPill();
    if (st === 'idle' && !syncedOnce) { syncedOnce = true; if (!Q && $('#overlay').hidden && !isTyping()) render(); }
  });
  setTimeout(() => { if (!syncedOnce && !Q && $('#overlay').hidden) render(); }, 9500);
  setTimeout(() => {
    if (joinKey) offerJoin(joinKey);
    else maybeAutoCreate();
  }, 1300);
  setTimeout(dailyBackup, 2500);
  setTimeout(maybeOfferInstall, 3500);
  addEventListener('online', maybeAutoCreate);
  navigator.storage?.persist?.();
}
// Ganti hari saat aplikasi masih terbuka (mis. lewat tengah malam)
let lastDay = today();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') checkDailyReminder();
  if (document.visibilityState === 'visible' && today() !== lastDay && !Q) { lastDay = today(); render(); setTimeout(dailyBackup, 1500); }
});
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const isLocal = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if (isLocal) {
    navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.unregister())).catch(() => {});
  } else {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController) toast('Versi baru terpasang. Tutup lalu buka lagi aplikasinya.');
    });
    addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
}
boot();
setTimeout(checkDailyReminder, 4000);
setInterval(checkDailyReminder, 30 * 60 * 1000);
