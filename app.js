'use strict';
/* =========================================================
   Lavendaily — jurnal konsisten
   Ganti nama aplikasi: ubah APP_NAME di sini, <title> di
   index.html, dan "name"/"short_name" di manifest.webmanifest
   ========================================================= */
const APP_NAME = 'Lavendaily';
const KEY = 'lavendaily:v1';
// Jarak ulang (hari) per level. Level 0 = baru/salah.
const INTERVALS = [1, 1, 3, 7, 14, 30, 60];
const MAX_BOX = 6;
const MASTERED = 4;
const HABITS = [
  { k: 'eng', label: 'Setoran Inggris', short: 'Inggris', icon: 'book', tab: 'words' },
  { k: 'draw', label: 'Gambar', short: 'Gambar', icon: 'brush', tab: 'draw' },
  { k: 'cali', label: 'Kalistenik', short: 'Latihan', icon: 'body', tab: 'cali' },
];
const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const ds = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => ds(new Date());
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ds(d); };
const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
const mondayOf = (s) => addDays(s, -((parse(s).getDay() + 6) % 7));
const fmtDate = (s) => { const d = parse(s); return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]}`; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
// Ikon & stempel dari icons.js
const I = (name, cls = '') => (window.ic ? window.ic(name, cls) : '');
const KINDS = () => window.STAMP_KINDS || ['heart', 'flower', 'star', 'bunny', 'strawberry', 'crown'];
const stampKind = (k) => (KINDS().includes(k) ? k : 'heart');
const STAMP = (k, label, cls = '') => (window.stampSVG ? window.stampSVG(stampKind(k), label, cls) : '');

/* ---------- state ---------- */
function defaults() {
  return {
    v: 1,
    started: today(),
    lastBackup: null,
    starterLoaded: false,
    settings: {
      me: 'Aku',
      partner: 'Sayang',
      targetBand: 7,
      targetDate: addDays(today(), 90),
      newPerDay: 10,
      direction: 'mix',
      freeze: 1,
      rewardDays: 30,
      rewardText: 'Date ke tempat pilihan dia',
    },
    words: [],
    log: {},
    presets: ['Push-up', 'Pull-up', 'Squat', 'Dips', 'Plank (detik)', 'Lunges', 'Australian row'],
  };
}
function load() {
  const d = defaults();
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (raw && typeof raw === 'object') return { ...d, ...raw, settings: { ...d.settings, ...raw.settings } };
  } catch (e) { /* data rusak → mulai baru */ }
  return d;
}
let S = load();
const UI = { tab: 'home', q: '', filter: 'all' };
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { toast('Gagal menyimpan. Coba backup lalu hapus beberapa data.'); }
}
const dayLog = (d) => (S.log[d] ||= {});

function isDone(d, k) {
  const l = S.log[d];
  if (!l) return false;
  if (k === 'eng') return !!l.eng?.done;
  if (k === 'draw') return !!l.draw?.entries?.length;
  if (k === 'cali') return !!l.cali?.items?.length;
  return false;
}

/** Streak beruntun, dengan jatah libur per minggu (Senin–Minggu). */
function streak(k) {
  let d = today(), n = 0;
  const used = {};
  if (!isDone(d, k)) d = addDays(d, -1); // hari ini belum selesai ≠ putus
  while (d >= S.started) {
    if (isDone(d, k)) n++;
    else {
      const w = mondayOf(d);
      used[w] = (used[w] || 0) + 1;
      if (used[w] > S.settings.freeze) break;
    }
    d = addDays(d, -1);
  }
  return n;
}
function freezeLeft(k) {
  const t = today();
  let missed = 0;
  for (let d = mondayOf(t); d < t; d = addDays(d, 1)) if (d >= S.started && !isDone(d, k)) missed++;
  return Math.max(0, S.settings.freeze - missed);
}

/* ---------- kata & jadwal ulang ---------- */
function ensureTodayNew() {
  const t = today();
  const have = S.words.filter((w) => w.intro === t).length;
  const need = S.settings.newPerDay - have;
  if (need <= 0) return;
  const fresh = S.words.filter((w) => !w.intro).slice(0, need);
  fresh.forEach((w) => { w.intro = t; w.due = t; w.box = 0; });
  if (fresh.length) save();
}
const dueWords = () => { const t = today(); return S.words.filter((w) => w.intro && w.due <= t); };
const guessType = (en) => { const n = en.trim().split(/\s+/).length; return n >= 4 ? 'kalimat' : n >= 2 ? 'frasa' : 'kata'; };
function newWord(en, meaning, ex = '', exId = '', type) {
  return { id: uid(), en: en.trim(), meaning: meaning.trim(), ex: ex.trim(), exId: exId.trim(), type: type || guessType(en), box: 0, intro: null, due: null, added: today(), right: 0, wrong: 0 };
}
function schedule(w, g) {
  const t = today();
  if (g === 'right') { w.box = Math.min(w.box + 1, MAX_BOX); w.due = addDays(t, INTERVALS[w.box]); w.right++; }
  else if (g === 'almost') { w.due = addDays(t, 1); }
  else { w.box = 0; w.due = addDays(t, 1); w.wrong++; }
}

/* ---------- foto (IndexedDB) ---------- */
const idb = {
  _db: null,
  open() {
    if (this._db) return Promise.resolve(this._db);
    return new Promise((res, rej) => {
      const r = indexedDB.open('lavendaily', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'id' });
      r.onsuccess = () => { this._db = r.result; res(r.result); };
      r.onerror = () => rej(r.error);
    });
  },
  async run(mode, fn) {
    const db = await this.open();
    return new Promise((res, rej) => {
      const tx = db.transaction('photos', mode);
      const req = fn(tx.objectStore('photos'));
      tx.oncomplete = () => res(req?.result);
      tx.onerror = () => rej(tx.error);
    });
  },
  put: (o) => idb.run('readwrite', (s) => s.put(o)),
  get: (id) => idb.run('readonly', (s) => s.get(id)),
  del: (id) => idb.run('readwrite', (s) => s.delete(id)),
  all: () => idb.run('readonly', (s) => s.getAll()),
  clear: () => idb.run('readwrite', (s) => s.clear()),
};
const photoCache = new Map();
async function loadPhotos() {
  for (const img of document.querySelectorAll('img[data-photo]')) {
    const id = img.dataset.photo;
    if (!photoCache.has(id)) {
      try { const p = await idb.get(id); photoCache.set(id, p?.data || ''); } catch { photoCache.set(id, ''); }
    }
    if (photoCache.get(id)) img.src = photoCache.get(id);
  }
}
function compress(file, max = 1200) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      res(c.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = rej;
    img.src = URL.createObjectURL(file);
  });
}

/* ---------- suara (pengucapan) ---------- */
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
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600);
}
function confetti() {
  const box = document.createElement('div');
  box.className = 'confetti';
  const colors = ['#b49cf0', '#8a6fd6', '#f6b5cf', '#f8e08e', '#a8d8bf', '#ffffff'];
  for (let i = 0; i < 46; i++) {
    const s = document.createElement('i');
    s.style.left = Math.random() * 100 + 'vw';
    s.style.animationDelay = Math.random() * 0.7 + 's';
    s.style.setProperty('--c', colors[i % colors.length]);
    s.style.setProperty('--dx', Math.random() * 140 - 70 + 'px');
    box.appendChild(s);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 4000);
}
function mascot(mood = 'happy') {
  const eyes = {
    happy: '<path d="M37 66q7-8 14 0M69 66q7-8 14 0" stroke="#3b2a5a" stroke-width="4.5" fill="none" stroke-linecap="round"/>',
    normal: '<circle cx="44" cy="65" r="6" fill="#3b2a5a"/><circle cx="76" cy="65" r="6" fill="#3b2a5a"/><circle cx="46" cy="63" r="2" fill="#fff"/><circle cx="78" cy="63" r="2" fill="#fff"/>',
    love: '<path d="M44 72l-7-7a4.5 4.5 0 0 1 7-5.5a4.5 4.5 0 0 1 7 5.5z" fill="#e0679d"/><path d="M76 72l-7-7a4.5 4.5 0 0 1 7-5.5a4.5 4.5 0 0 1 7 5.5z" fill="#e0679d"/>',
    sleepy: '<path d="M37 66h14M69 66h14" stroke="#3b2a5a" stroke-width="4.5" stroke-linecap="round"/>',
  }[mood];
  const mouth = mood === 'sleepy' ? '<ellipse cx="60" cy="82" rx="4" ry="3" fill="#3b2a5a"/>' : '<path d="M53 79q7 8 14 0" stroke="#3b2a5a" stroke-width="4" fill="none" stroke-linecap="round"/>';
  return `<svg viewBox="0 0 120 120" class="mascot-svg" aria-hidden="true">
    <g stroke="#3b2a5a" stroke-width="2.5">
      <ellipse cx="40" cy="30" rx="11" ry="25" transform="rotate(-14 40 30)" fill="#cbb9f5"/>
      <ellipse cx="80" cy="30" rx="11" ry="25" transform="rotate(14 80 30)" fill="#cbb9f5"/>
      <ellipse cx="60" cy="74" rx="46" ry="40" fill="#d9ccfa"/>
    </g>
    <ellipse cx="40" cy="33" rx="4.5" ry="15" transform="rotate(-14 40 33)" fill="#f6c3da"/>
    <ellipse cx="80" cy="33" rx="4.5" ry="15" transform="rotate(14 80 33)" fill="#f6c3da"/>
    <path d="M30 56q8-14 24-16" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".7"/>
    ${eyes}
    <ellipse cx="32" cy="80" rx="8" ry="4.5" fill="#f3a9c9" opacity=".9"/>
    <ellipse cx="88" cy="80" rx="8" ry="4.5" fill="#f3a9c9" opacity=".9"/>
    ${mouth}
  </svg>`;
}

/* ---------- overlay ---------- */
function openSheet(html, cls = '') {
  const o = $('#overlay');
  o.className = cls;
  o.innerHTML = `<div class="sheet">${html}</div>`;
  o.hidden = false;
  document.body.classList.add('noscroll');
}
function closeSheet() {
  const o = $('#overlay');
  o.hidden = true; o.innerHTML = ''; o.className = '';
  document.body.classList.remove('noscroll');
}

/* =========================================================
   VIEWS
   ========================================================= */
const VIEWS = {};

VIEWS.home = () => {
  const t = today(), s = S.settings;
  const st = streak('eng');
  const doneN = HABITS.filter((h) => isDone(t, h.k)).length;
  const due = dueWords();
  const newN = due.filter((w) => w.box === 0 && w.intro === t && !w.right && !w.wrong).length;
  const eng = S.log[t]?.eng;
  const mood = doneN === 3 ? 'love' : doneN ? 'happy' : new Date().getHours() >= 21 ? 'sleepy' : 'normal';
  const greet = doneN === 3 ? 'Semua beres hari ini. Bangga!'
    : doneN ? `Mantap, tinggal ${3 - doneN} lagi.` : 'Satu hal kecil dulu, yuk.';
  const left = diffDays(t, s.targetDate);
  const span = Math.max(1, diffDays(S.started, s.targetDate));
  const timePct = clamp(Math.round((diffDays(S.started, t) / span) * 100), 0, 100);
  const note = Object.keys(S.log).sort().reverse().map((d) => ({ d, e: S.log[d].eng })).find((x) => x.e?.note);
  const rewardPct = clamp(Math.round((st / s.rewardDays) * 100), 0, 100);
  const mastered = S.words.filter((w) => w.box >= MASTERED).length;
  const tot = S.words.reduce((a, w) => [a[0] + w.right, a[1] + w.right + w.wrong], [0, 0]);
  const acc = tot[1] ? Math.round((tot[0] / tot[1]) * 100) : 0;
  const needBackup = S.words.length && (!S.lastBackup || diffDays(S.lastBackup, t) >= 7);

  return `
  <header class="hero">
    <div class="mascot bob">${mascot(mood)}</div>
    <div>
      <p class="muted">${fmtDate(t)}</p>
      <h1>Halo, ${esc(s.me)}</h1>
      <p class="greet hand">${greet}</p>
    </div>
  </header>

  <section class="card streak-card">
    <div class="streak-num"><b>${st}</b><span>hari beruntun<br>setoran Inggris</span>${I('flame', 'xl')}</div>
    <div class="weekgrid">
      <div class="wk-head"><span></span>${['S', 'S', 'R', 'K', 'J', 'S', 'M'].map((x) => `<i>${x}</i>`).join('')}</div>
      ${HABITS.map((h) => `<div class="wk-row"><span>${I(h.icon, 'sm')}</span>${weekDots(h.k)}</div>`).join('')}
    </div>
    <p class="tiny">${I('lifebuoy', 'sm')} Jatah libur minggu ini: <b>${freezeLeft('eng')}</b>. Bolos sehari tidak memutus streak.</p>
  </section>

  <section class="card setor-card">
    <h2>${I('bookOpen')} Setoran Inggris</h2>
    ${eng?.done ? `<div class="done-pill">${I('check', 'sm')} Sudah setor hari ini, ${eng.right}/${eng.total} benar</div>` : ''}
    <p class="muted">${due.length ? `<b class="hl">${due.length} kartu</b> siap disetor (${newN} kata baru)` : S.words.length ? 'Tidak ada kartu jatuh tempo. Bisa latihan acak.' : 'Belum ada kata. Tambah dulu di tab Kata.'}</p>
    <button class="btn big" data-act="quiz" data-mode="pacar">${I('couple')} Setoran ke ${esc(s.partner)}</button>
    <div class="row2">
      <button class="btn soft" data-act="study">${I('eye')} Hafalin dulu</button>
      <button class="btn soft" data-act="quiz" data-mode="mandiri">${I('user')} Mandiri</button>
    </div>
  </section>

  ${note ? `<section class="card note-card"><span class="stamp-big">${STAMP(note.e.stamp, 'DITERIMA')}</span><div><p class="tiny">Pesan dari ${esc(s.partner)} · ${fmtDate(note.d)}</p><p class="note hand">${esc(note.e.note)}</p></div></section>` : ''}

  <section class="habits">
    ${HABITS.map((h) => `<button class="habit ${isDone(t, h.k) ? 'ok' : ''}" data-act="tab" data-tab="${h.tab}">
      <span class="h-emo">${I(h.icon, 'lg')}</span><b>${h.short}</b><small>${isDone(t, h.k) ? 'Selesai' : 'Belum'}</small><em>${I('flame', 'sm')} ${streak(h.k)}</em></button>`).join('')}
  </section>

  <section class="card">
    <div class="between"><h2>${I('target')} IELTS Band ${esc(s.targetBand)}</h2><span class="pill">${left >= 0 ? `${left} hari lagi` : 'Target lewat'}</span></div>
    <div class="bar"><i style="width:${timePct}%"></i></div>
    <p class="tiny">Target ${fmtDate(s.targetDate)} ${parse(s.targetDate).getFullYear()} · waktu berjalan ${timePct}%</p>
    <div class="stats">
      <div><b>${S.words.length}</b><small>kata</small></div>
      <div><b>${mastered}</b><small>dikuasai</small></div>
      <div><b>${acc}%</b><small>akurasi</small></div>
    </div>
  </section>

  <section class="card reward-card">
    <div class="between"><h2>${I('gift')} Hadiah</h2><span class="pill">${st}/${s.rewardDays} hari</span></div>
    <p class="hand reward-text">${esc(s.rewardText)}</p>
    <div class="bar pink"><i style="width:${rewardPct}%"></i></div>
    ${rewardPct >= 100 ? `<p class="tiny">${I('sparkle', 'sm')} Hadiah sudah bisa ditagih!</p>` : ''}
  </section>

  <section class="card">
    <h2>${I('calendar')} 12 minggu terakhir</h2>
    ${heatmap()}
    <div class="legend"><span>0</span><i class="l0"></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><span>3/3</span></div>
  </section>

  ${needBackup ? `<button class="card backup-nudge" data-act="tab" data-tab="more">${I('download')} Sudah seminggu belum backup. Ketuk untuk backup data.</button>` : ''}
  `;
};

function weekDots(k) {
  const t = today(), m = mondayOf(t);
  let h = '';
  for (let i = 0; i < 7; i++) {
    const d = addDays(m, i);
    const c = d > t ? 'fut' : isDone(d, k) ? 'on' : d === t ? 'now' : d < S.started ? 'fut' : 'off';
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

/* ---------- tab Kata ---------- */
VIEWS.words = () => {
  const nNew = S.words.filter((w) => !w.intro).length;
  const nLearn = S.words.filter((w) => w.intro && w.box < MASTERED).length;
  const nM = S.words.filter((w) => w.box >= MASTERED).length;
  const chip = (f, label) => `<button class="chip ${UI.filter === f ? 'sel' : ''}" data-act="filter" data-f="${f}">${label}</button>`;
  return `
  <header class="page-head"><h1>Kata &amp; Kalimat</h1><p class="muted">${S.words.length} total · ${S.settings.newPerDay} kata baru per hari</p></header>
  <div class="row3">
    <button class="btn" data-act="addWord">${I('plus')} Tambah</button>
    <button class="btn soft" data-act="bulk">${I('list')} Banyak</button>
    <button class="btn soft" data-act="study">${I('eye')} Hari ini</button>
  </div>
  ${!S.starterLoaded ? `<button class="card starter" data-act="starter">${I('package', 'lg')}<b>Muat paket awal IELTS</b><span class="muted">${STARTER_WORDS.length} kata, frasa &amp; kalimat siap pakai</span></button>` : ''}
  <label class="search">${I('search')}<input type="search" placeholder="Cari kata atau arti" value="${esc(UI.q)}" data-input="search"></label>
  <div class="chips">${chip('all', `Semua ${S.words.length}`)}${chip('new', `Antre ${nNew}`)}${chip('learn', `Dipelajari ${nLearn}`)}${chip('mastered', `Dikuasai ${nM}`)}</div>
  <ul class="wordlist" id="wordlist">${wordListHTML()}</ul>
  <p class="tiny center">Titik level naik tiap jawaban benar. Makin tinggi, makin jarang muncul (1, 3, 7, 14, 30, 60 hari).</p>`;
};
function wordListHTML() {
  const t = today(), q = UI.q.trim().toLowerCase();
  let list = S.words.slice().reverse();
  if (q) list = list.filter((w) => w.en.toLowerCase().includes(q) || w.meaning.toLowerCase().includes(q));
  if (UI.filter === 'new') list = list.filter((w) => !w.intro);
  if (UI.filter === 'learn') list = list.filter((w) => w.intro && w.box < MASTERED);
  if (UI.filter === 'mastered') list = list.filter((w) => w.box >= MASTERED);
  if (!list.length) return `<li class="empty">${S.words.length ? 'Tidak ada yang cocok.' : 'Belum ada kata. Tambah satu, atau muat paket awal di atas.'}</li>`;
  return list.map((w) => {
    const due = !w.intro ? 'antre' : w.due <= t ? 'hari ini' : `${diffDays(t, w.due)} hr lagi`;
    const lvl = Array.from({ length: MAX_BOX }, (_, i) => `<i class="${i < w.box ? 'on' : ''}"></i>`).join('');
    return `<li class="word" data-act="editWord" data-id="${w.id}">
      <div class="w-main"><b>${esc(w.en)}</b> <span class="badge ${w.type}">${w.type}</span><br><span class="muted">${esc(w.meaning)}</span></div>
      <div class="w-side">${spk(w.en)}<div class="lvl">${lvl}</div><small>${due}</small></div>
    </li>`;
  }).join('');
}
function wordForm(w) {
  const e = !!w;
  w ||= { en: '', meaning: '', ex: '', exId: '', type: 'kata' };
  const opt = (v) => `<option value="${v}" ${w.type === v ? 'selected' : ''}>${v}</option>`;
  openSheet(`
  <form data-form="word" class="form">
    <h2>${e ? `${I('pencil')} Ubah kata` : `${I('plus')} Tambah kata`}</h2>
    <input type="hidden" name="id" value="${e ? w.id : ''}">
    <label>Bahasa Inggris<input name="en" required autocomplete="off" autocapitalize="off" value="${esc(w.en)}" placeholder="contoh: meticulous"></label>
    <label>Arti (Indonesia)<input name="meaning" required autocomplete="off" value="${esc(w.meaning)}" placeholder="contoh: sangat teliti"></label>
    <label>Jenis<select name="type">${opt('kata')}${opt('frasa')}${opt('kalimat')}</select></label>
    <label><span>Contoh kalimat <small>(opsional)</small></span><textarea name="ex" rows="2" autocapitalize="off">${esc(w.ex)}</textarea></label>
    <label><span>Terjemahan contoh <small>(opsional)</small></span><input name="exId" value="${esc(w.exId)}"></label>
    ${e ? `<p class="tiny">Level ${w.box}/${MAX_BOX} · benar ${w.right} · salah ${w.wrong}</p>` : ''}
    <div class="row2"><button type="button" class="btn soft" data-act="close">Batal</button><button class="btn">${I('check')} Simpan</button></div>
    ${e ? `<div class="row2"><button type="button" class="btn ghost" data-act="resetWord" data-id="${w.id}">${I('reset')} Ulang dari nol</button><button type="button" class="btn danger" data-act="delWord" data-id="${w.id}">${I('trash')} Hapus</button></div>` : ''}
  </form>`);
  setTimeout(() => $('#overlay input[name=en]')?.focus(), 50);
}

/* ---------- tab Gambar ---------- */
VIEWS.draw = () => {
  const t = today();
  const all = Object.keys(S.log).sort().reverse().flatMap((d) => (S.log[d].draw?.entries || []).map((x) => ({ ...x, date: d })));
  const todays = all.filter((x) => x.date === t);
  const days = new Set(all.map((x) => x.date)).size;
  const mins = all.reduce((a, x) => a + (+x.minutes || 0), 0);
  return `
  <header class="page-head"><h1>Gambar</h1><p class="muted">${I('flame', 'sm')} ${streak('draw')} hari beruntun · ${days} hari · ${Math.round((mins / 60) * 10) / 10} jam total</p></header>
  <section class="card">
    <h2>Hari ini ${todays.length ? `<span class="pill ok">${I('check', 'sm')} selesai</span>` : ''}</h2>
    <form data-form="draw" class="form">
      <label class="upload"><input type="file" name="photo" accept="image/*" data-change="preview"><span id="prev">${I('camera', 'xl')}<br>Ketuk untuk pilih foto gambar</span></label>
      <div class="row2">
        <label>Durasi (menit)<input type="number" name="minutes" min="0" max="600" inputmode="numeric" placeholder="30"></label>
        <label>Topik<input name="note" placeholder="contoh: tangan, wajah"></label>
      </div>
      <button class="btn big">${I('upload')} Setor gambar</button>
    </form>
  </section>
  <section class="card">
    <h2>${I('image')} Galeri progres</h2>
    ${all.length ? `<div class="gallery">${all.map((x) => `<button class="ph" data-act="viewDraw" data-id="${x.id}" data-date="${x.date}">
      ${x.photo ? `<img data-photo="${x.photo}" alt="">` : `<span class="noimg">${I('brush', 'xl')}</span>`}
      <small>${fmtDate(x.date).split(', ')[1]}${x.minutes ? ` · ${x.minutes}m` : ''}</small></button>`).join('')}</div>`
    : '<p class="empty">Belum ada gambar. Gambar pertama selalu yang paling berharga.</p>'}
  </section>`;
};

/* ---------- tab Kalistenik ---------- */
VIEWS.cali = () => {
  const t = today();
  const items = S.log[t]?.cali?.items || [];
  const pb = {};
  const hist = [];
  Object.keys(S.log).sort().reverse().forEach((d) => {
    const it = S.log[d].cali?.items;
    if (!it?.length) return;
    it.forEach((x) => { pb[x.name] = Math.max(pb[x.name] || 0, +x.reps || 0); });
    if (d !== t && hist.length < 14) hist.push({ d, it });
  });
  const fmtItems = (it) => it.map((x) => `${esc(x.name)} ${x.sets}×${x.reps}`).join(' · ');
  return `
  <header class="page-head"><h1>Kalistenik</h1><p class="muted">${I('flame', 'sm')} ${streak('cali')} hari beruntun</p></header>
  <section class="card">
    <h2>Hari ini ${items.length ? `<span class="pill ok">${I('check', 'sm')} selesai</span>` : ''}</h2>
    <div class="chips">${S.presets.map((p) => `<button class="chip" data-act="pickEx" data-name="${esc(p)}">${esc(p)}</button>`).join('')}</div>
    <form data-form="cali" class="form">
      <label>Gerakan<input name="name" list="presets" required autocomplete="off" placeholder="pilih di atas atau ketik"></label>
      <datalist id="presets">${S.presets.map((p) => `<option value="${esc(p)}">`).join('')}</datalist>
      <div class="row2">
        <label>Set<input type="number" name="sets" min="1" max="50" value="3" inputmode="numeric" required></label>
        <label>Repetisi / detik<input type="number" name="reps" min="1" max="9999" inputmode="numeric" required placeholder="12"></label>
      </div>
      <button class="btn big">${I('plus')} Catat</button>
    </form>
    ${items.length ? `<ul class="list">${items.map((x) => `<li><span><b>${esc(x.name)}</b> ${x.sets} × ${x.reps}${pb[x.name] === +x.reps ? ` ${I('medal', 'sm')}` : ''}</span><button class="x" data-act="delCali" data-id="${x.id}" aria-label="Hapus">${I('x', 'sm')}</button></li>`).join('')}</ul>` : ''}
  </section>
  ${Object.keys(pb).length ? `<section class="card"><h2>${I('trophy')} Rekor pribadi</h2><ul class="list">${Object.entries(pb).sort((a, b) => b[1] - a[1]).map(([n, r]) => `<li><span>${esc(n)}</span><b>${r}</b></li>`).join('')}</ul><p class="tiny">Repetisi terbanyak dalam satu set.</p></section>` : ''}
  <section class="card"><h2>${I('calendar')} Riwayat</h2>
    ${hist.length ? `<ul class="list hist">${hist.map((h) => `<li><small>${fmtDate(h.d)}</small><span>${fmtItems(h.it)}</span></li>`).join('')}</ul>` : '<p class="empty">Riwayat latihan akan muncul di sini.</p>'}
  </section>`;
};

/* ---------- pasang sebagai aplikasi (PWA) ---------- */
let installEvt = null;
const INSTALL_KEY = 'lavendaily:install-later';
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installSnoozed = () => { const v = localStorage.getItem(INSTALL_KEY); return !!v && diffDays(v, today()) < 3; };
function maybeOfferInstall() {
  if (isStandalone() || installSnoozed() || !$('#overlay').hidden) return;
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

/* ---------- tab Lainnya ---------- */
VIEWS.more = () => {
  const s = S.settings;
  const sel = (v, l) => `<option value="${v}" ${s.direction === v ? 'selected' : ''}>${l}</option>`;
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  return `
  <header class="page-head"><h1>Lainnya</h1></header>
  ${!standalone ? `<section class="card install">
    <h2>${I('phone')} Pasang di HP</h2>
    ${installEvt ? `<button class="btn big" data-act="install">${I('download')} Pasang aplikasi</button>` : '<p class="muted"><b>Android (Chrome):</b> menu ⋮ lalu <i>Tambahkan ke layar utama</i>.<br><b>iPhone (Safari):</b> tombol Bagikan lalu <i>Tambah ke Layar Utama</i>.</p>'}
  </section>` : ''}
  <section class="card">
    <h2>${I('couple')} Profil &amp; target</h2>
    <form data-form="settings" class="form">
      <div class="row2">
        <label>Nama kamu<input name="me" value="${esc(s.me)}" required></label>
        <label>Nama pacar<input name="partner" value="${esc(s.partner)}" required></label>
      </div>
      <div class="row2">
        <label>Target band<input type="number" name="targetBand" min="1" max="9" step="0.5" value="${esc(s.targetBand)}"></label>
        <label>Tanggal target<input type="date" name="targetDate" value="${esc(s.targetDate)}"></label>
      </div>
      <div class="row2">
        <label>Kata baru / hari<input type="number" name="newPerDay" min="0" max="50" value="${esc(s.newPerDay)}"></label>
        <label>Jatah libur / minggu<input type="number" name="freeze" min="0" max="3" value="${esc(s.freeze)}"></label>
      </div>
      <label>Arah kuis<select name="direction">${sel('mix', 'Campur')}${sel('id2en', 'Arti → Inggris')}${sel('en2id', 'Inggris → arti')}</select></label>
      <div class="row2">
        <label>Hadiah setelah (hari)<input type="number" name="rewardDays" min="1" max="365" value="${esc(s.rewardDays)}"></label>
        <label>Hadiahnya<input name="rewardText" value="${esc(s.rewardText)}"></label>
      </div>
      <button class="btn big">${I('check')} Simpan pengaturan</button>
    </form>
  </section>
  <section class="card">
    <h2>${I('download')} Backup data</h2>
    <p class="muted">Semua data tersimpan <b>di HP ini saja</b>. Backup rutin supaya aman kalau ganti HP atau data browser terhapus.</p>
    <p class="tiny">Backup terakhir: ${S.lastBackup ? fmtDate(S.lastBackup) : 'belum pernah'}</p>
    <div class="row2">
      <button class="btn" data-act="export">${I('download')} Backup</button>
      <label class="btn soft filebtn">${I('upload')} Pulihkan<input type="file" accept="application/json,.json" data-change="import" hidden></label>
    </div>
  </section>
  <section class="card">
    <h2>${I('pin')} Cara pakai</h2>
    <ol class="howto">
      <li>Tambah kata di tab <b>Kata</b> (atau muat paket awal). Tiap hari ${s.newPerDay} kata baru otomatis masuk jadwal.</li>
      <li>Siang: buka <b>Hafalin dulu</b>, dengarkan pengucapannya, lalu hafalkan.</li>
      <li>Malam: kasih HP ke ${esc(s.partner)}, pilih <b>Setoran</b>. Dia cukup baca tulisan, buka jawaban, lalu pilih Benar / Hampir / Salah, dan kasih cap paraf.</li>
      <li>Yang salah muncul lagi besok. Yang benar muncul makin jarang.</li>
      <li>Setor juga foto gambar dan catat latihan. Semua masuk kalender.</li>
    </ol>
  </section>
  <section class="card danger-zone">
    <h2>${I('alert')} Zona bahaya</h2>
    <button class="btn danger" data-act="wipe">${I('trash')} Hapus semua data</button>
  </section>
  <p class="tiny center">${APP_NAME}</p>`;
};

/* =========================================================
   SETORAN (kuis)
   ========================================================= */
let Q = null;
function pickDir(w) {
  if (w.type === 'kalimat') return 'id2en';
  const d = S.settings.direction;
  return d === 'mix' ? (Math.random() < 0.5 ? 'id2en' : 'en2id') : d;
}
function startQuiz(mode) {
  ensureTodayNew();
  let pool = dueWords(), practice = false;
  if (!pool.length) {
    const known = S.words.filter((w) => w.intro);
    if (!known.length) { toast('Belum ada kata. Tambah dulu ya.'); UI.tab = 'words'; render(); return; }
    pool = shuffle(known).slice(0, 15);
    practice = true;
  }
  Q = { mode, practice, cards: shuffle(pool).map((w) => ({ id: w.id, dir: pickDir(w), retry: false })), i: 0, right: 0, wrong: 0, almost: 0, total: pool.length, wrongIds: [], revealed: false, done: false, stamp: 'heart' };
  openSheet('', 'full');
  renderQuiz();
}
function renderQuiz() {
  const sheet = $('#overlay .sheet');
  if (!Q || !sheet) return;
  if (Q.done) { sheet.innerHTML = quizSummary(); return; }
  const card = Q.cards[Q.i];
  const w = S.words.find((x) => x.id === card.id);
  if (!w) { Q.i++; if (Q.i >= Q.cards.length) Q.done = true; return renderQuiz(); }
  const s = S.settings, pacar = Q.mode === 'pacar';
  const isSent = w.type === 'kalimat';
  const pct = Math.round((Q.i / Q.cards.length) * 100);
  let say, prompt;
  if (card.dir === 'id2en') {
    say = pacar ? `Tanya ke ${esc(s.me)}: <b>"${isSent ? 'Bahasa Inggrisnya kalimat ini apa?' : 'Bahasa Inggrisnya apa?'}"</b>` : 'Ucapkan bahasa Inggrisnya keras-keras.';
    prompt = `<div class="prompt id">${esc(w.meaning)}</div>`;
  } else {
    say = pacar ? 'Tunjukkan layar atau tekan tombol suara, lalu tanya: <b>"Artinya apa?"</b>' : 'Apa artinya? Jawab dulu sebelum dibuka.';
    prompt = `<div class="prompt en">${esc(w.en)} ${spk(w.en, 'lg')}</div>`;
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
    <p class="quiz-mode">${pacar ? `${I('couple', 'sm')} Setoran ke ${esc(s.partner)}` : `${I('user', 'sm')} Mandiri`}${Q.practice ? ` · ${I('dice', 'sm')} latihan acak` : ''}${card.retry ? ` · ${I('repeat', 'sm')} ulangi` : ''}</p>
    <div class="flash ${Q.revealed ? 'open' : ''}">
      <p class="say">${say}</p>
      ${prompt}
      ${Q.revealed ? `
      <div class="answer">
        <p class="tiny">Jawaban yang benar</p>
        <div class="ans-en">${esc(w.en)} ${spk(w.en)}</div>
        <div class="ans-id">${esc(w.meaning)}</div>
        ${w.ex ? `<div class="ex">"${esc(w.ex)}" ${spk(w.ex)}${w.exId ? `<small>${esc(w.exId)}</small>` : ''}</div>` : ''}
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
  const w = S.words.find((x) => x.id === card.id);
  if (w && !card.retry) {
    if (!Q.practice) schedule(w, g);
    Q[g]++;
    if (g !== 'right') { Q.wrongIds.push(w.id); Q.cards.push({ ...card, retry: true }); }
    save();
  }
  Q.i++; Q.revealed = false;
  if (Q.i >= Q.cards.length) Q.done = true;
  renderQuiz();
}
function quizSummary() {
  const s = S.settings, pct = Q.total ? Math.round((Q.right / Q.total) * 100) : 0;
  const title = pct >= 90 ? 'Sempurna!' : pct >= 70 ? 'Hebat banget!' : pct >= 50 ? 'Lumayan, besok lebih baik.' : 'Gapapa, yang salah muncul lagi besok.';
  const wrong = Q.wrongIds.map((id) => S.words.find((w) => w.id === id)).filter(Boolean);
  return `
  <div class="quiz summary">
    <div class="mascot bob big">${mascot(pct >= 70 ? 'love' : 'happy')}</div>
    <h2>${title}</h2>
    <div class="score"><b>${Q.right}</b><span>/${Q.total} benar</span></div>
    <div class="chips center"><span class="chip">${I('check', 'sm')} ${Q.right}</span><span class="chip">${I('tilde', 'sm')} ${Q.almost}</span><span class="chip">${I('x', 'sm')} ${Q.wrong}</span></div>
    ${wrong.length ? `<div class="card soft-card"><p class="tiny">Perlu diulang besok:</p><ul class="list">${wrong.map((w) => `<li><span><b>${esc(w.en)}</b> — ${esc(w.meaning)}</span>${spk(w.en)}</li>`).join('')}</ul></div>` : ''}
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
  const t = today(), l = dayLog(t), prev = l.eng || {};
  const note = $('#qnote')?.value.trim();
  l.eng = {
    done: true,
    mode: prev.mode === 'pacar' ? 'pacar' : Q.mode,
    right: (prev.right || 0) + Q.right,
    wrong: (prev.wrong || 0) + Q.wrong,
    almost: (prev.almost || 0) + Q.almost,
    total: (prev.total || 0) + Q.total,
    stamp: Q.mode === 'pacar' ? Q.stamp : prev.stamp || null,
    note: note || prev.note || '',
  };
  save();
  Q = null;
  closeSheet();
  UI.tab = 'home';
  render();
  confetti();
  toast('Setoran tersimpan.');
}
function studySheet() {
  ensureTodayNew();
  const t = today();
  const due = dueWords().sort((a, b) => (a.intro === t ? 0 : 1) - (b.intro === t ? 0 : 1));
  openSheet(`
  <div class="study">
    <div class="between"><h2>${I('bookOpen')} Hafalan hari ini</h2><button class="icon" data-act="close" aria-label="Tutup">${I('x')}</button></div>
    <p class="muted">${due.length} kartu · ketuk ikon suara untuk dengar pengucapan</p>
    ${due.length ? `<ul class="study-list">${due.map((w) => `<li>
      <div class="between"><b class="en">${esc(w.en)}</b>${spk(w.en)}</div>
      <div class="id">${esc(w.meaning)} ${w.intro === t && w.box === 0 ? '<span class="badge new">baru</span>' : ''}</div>
      ${w.ex ? `<div class="ex">"${esc(w.ex)}" ${spk(w.ex)}${w.exId ? `<small>${esc(w.exId)}</small>` : ''}</div>` : ''}
    </li>`).join('')}</ul>` : '<p class="empty">Tidak ada hafalan jatuh tempo hari ini.</p>'}
    <button class="btn big" data-act="quiz" data-mode="pacar">${I('couple')} Siap setoran</button>
  </div>`);
}

/* =========================================================
   AKSI
   ========================================================= */
const ACTIONS = {
  tab: (el) => { UI.tab = el.dataset.tab; render(); scrollTo(0, 0); },
  close: closeSheet,
  speak: (el) => speak(el.dataset.text),
  quiz: (el) => { closeSheet(); startQuiz(el.dataset.mode); },
  study: studySheet,
  reveal: () => {
    Q.revealed = true; renderQuiz();
    const c = Q.cards[Q.i], w = S.words.find((x) => x.id === c.id);
    if (Q.mode === 'pacar' && c.dir === 'id2en' && w) speak(w.en);
  },
  grade: (el) => grade(el.dataset.g),
  stamp: (el) => {
    Q.stamp = el.dataset.s;
    document.querySelectorAll('.stamp').forEach((b) => b.classList.toggle('sel', b === el));
  },
  saveQuiz,
  quitQuiz: () => {
    if (Q && !Q.done && Q.i > 0 && !confirm('Setoran belum selesai. Keluar sekarang?\n(Nilai kartu yang sudah dijawab tetap tersimpan)')) return;
    if (Q?.done) return saveQuiz();
    Q = null; closeSheet(); render();
  },
  filter: (el) => { UI.filter = el.dataset.f; render(); },
  addWord: () => wordForm(),
  editWord: (el) => wordForm(S.words.find((w) => w.id === el.dataset.id)),
  delWord: (el) => {
    if (!confirm('Hapus kata ini?')) return;
    S.words = S.words.filter((w) => w.id !== el.dataset.id);
    save(); closeSheet(); render(); toast('Kata dihapus.');
  },
  resetWord: (el) => {
    const w = S.words.find((x) => x.id === el.dataset.id);
    if (!w) return;
    Object.assign(w, { box: 0, due: today(), intro: w.intro || today(), right: 0, wrong: 0 });
    save(); closeSheet(); render(); toast('Kata diulang dari nol.');
  },
  bulk: () => openSheet(`
    <form data-form="bulk" class="form">
      <h2>${I('list')} Tambah banyak sekaligus</h2>
      <p class="muted">Satu baris satu kata. Format:<br><code>inggris | arti | contoh kalimat (opsional)</code></p>
      <textarea name="text" rows="9" autocapitalize="off" placeholder="meticulous | sangat teliti | She is meticulous about her work.&#10;commute | perjalanan pulang-pergi kerja&#10;It depends on the situation. | Tergantung situasinya."></textarea>
      <div class="row2"><button type="button" class="btn soft" data-act="close">Batal</button><button class="btn">${I('plus')} Tambahkan</button></div>
    </form>`),
  starter: () => {
    const have = new Set(S.words.map((w) => w.en.toLowerCase()));
    const add = STARTER_WORDS.filter(([en]) => !have.has(en.toLowerCase())).map(([en, m, ex, exId]) => newWord(en, m, ex, exId));
    S.words.push(...add);
    S.starterLoaded = true;
    save(); render(); toast(`${add.length} kata ditambahkan.`);
  },
  pickEx: (el) => { $('form[data-form=cali] [name=name]').value = el.dataset.name; $('form[data-form=cali] [name=reps]').focus(); },
  delCali: (el) => {
    const c = S.log[today()]?.cali;
    if (!c) return;
    c.items = c.items.filter((x) => x.id !== el.dataset.id);
    save(); render();
  },
  viewDraw: (el) => {
    const e = S.log[el.dataset.date]?.draw?.entries?.find((x) => x.id === el.dataset.id);
    if (!e) return;
    openSheet(`
      <div class="viewer">
        <div class="between"><h2>${fmtDate(el.dataset.date)}</h2><button class="icon" data-act="close" aria-label="Tutup">${I('x')}</button></div>
        ${e.photo ? `<img data-photo="${e.photo}" alt="">` : `<div class="noimg big">${I('brush', 'xl')}</div>`}
        <p>${e.minutes ? `${I('clock', 'sm')} ${e.minutes} menit` : ''} ${e.note ? `· ${esc(e.note)}` : ''}</p>
        <button class="btn danger" data-act="delDraw" data-id="${e.id}" data-date="${el.dataset.date}">${I('trash')} Hapus</button>
      </div>`);
    loadPhotos();
  },
  delDraw: async (el) => {
    if (!confirm('Hapus gambar ini?')) return;
    const d = S.log[el.dataset.date]?.draw;
    const e = d?.entries.find((x) => x.id === el.dataset.id);
    if (!e) return;
    d.entries = d.entries.filter((x) => x !== e);
    if (e.photo) { await idb.del(e.photo).catch(() => {}); photoCache.delete(e.photo); }
    save(); closeSheet(); render();
  },
  install: async () => {
    if (!installEvt) return;
    const e = installEvt;
    installEvt = null; // prompt() hanya bisa dipanggil sekali per event
    e.prompt();
    const { outcome } = await e.userChoice;
    if (outcome !== 'accepted') localStorage.setItem(INSTALL_KEY, today());
    if ($('.install-sheet')) closeSheet();
    render();
  },
  installLater: () => { localStorage.setItem(INSTALL_KEY, today()); closeSheet(); },
  export: async () => {
    const photos = await idb.all().catch(() => []);
    S.lastBackup = today(); save();
    const blob = new Blob([JSON.stringify({ app: APP_NAME, v: 1, exported: new Date().toISOString(), state: S, photos })], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${APP_NAME.toLowerCase()}-backup-${today()}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    render(); toast('Backup diunduh.');
  },
  wipe: async () => {
    if (!confirm('Yakin hapus SEMUA data? Ini tidak bisa dibatalkan.')) return;
    if (prompt('Ketik HAPUS untuk konfirmasi') !== 'HAPUS') return;
    localStorage.removeItem(KEY);
    await idb.clear().catch(() => {});
    photoCache.clear();
    S = defaults(); save(); UI.tab = 'home'; render(); toast('Semua data dihapus.');
  },
};

const FORMS = {
  word: (f, fd) => {
    const id = fd.get('id');
    const v = { en: fd.get('en').trim(), meaning: fd.get('meaning').trim(), ex: fd.get('ex').trim(), exId: fd.get('exId').trim(), type: fd.get('type') };
    if (id) Object.assign(S.words.find((w) => w.id === id), v);
    else S.words.push(newWord(v.en, v.meaning, v.ex, v.exId, v.type));
    save(); closeSheet(); render(); toast(id ? 'Tersimpan.' : 'Kata ditambahkan.');
  },
  bulk: (f, fd) => {
    const add = fd.get('text').split('\n').map((l) => l.split(/\s*[|\t]\s*/)).filter((p) => p[0]?.trim() && p[1]?.trim())
      .map(([en, m, ex = '', exId = '']) => newWord(en, m, ex, exId));
    if (!add.length) return toast('Format belum sesuai. Pakai: inggris | arti');
    S.words.push(...add);
    save(); closeSheet(); render(); toast(`${add.length} kata ditambahkan.`);
  },
  draw: async (f, fd) => {
    const file = fd.get('photo'), minutes = +fd.get('minutes') || 0, note = fd.get('note').trim();
    if (!(file && file.size) && !minutes) return toast('Pilih foto atau isi durasi dulu.');
    const btn = f.querySelector('button'); btn.disabled = true; btn.textContent = 'Menyimpan...';
    let photo = null;
    try {
      if (file && file.size) {
        photo = uid();
        const data = await compress(file);
        await idb.put({ id: photo, date: today(), data });
        photoCache.set(photo, data);
      }
    } catch (e) { render(); return toast('Gagal memproses foto.'); }
    const l = dayLog(today());
    (l.draw ||= { entries: [] }).entries.push({ id: uid(), photo, minutes, note });
    save(); render(); confetti(); toast('Gambar disetor.');
  },
  cali: (f, fd) => {
    const name = fd.get('name').trim();
    if (!name) return;
    const l = dayLog(today());
    (l.cali ||= { items: [] }).items.push({ id: uid(), name, sets: +fd.get('sets') || 1, reps: +fd.get('reps') || 0 });
    if (!S.presets.some((p) => p.toLowerCase() === name.toLowerCase())) S.presets.push(name);
    const first = l.cali.items.length === 1;
    save(); render();
    if (first) confetti();
    toast('Tercatat.');
  },
  settings: (f, fd) => {
    const s = S.settings;
    s.me = fd.get('me').trim() || 'Aku';
    s.partner = fd.get('partner').trim() || 'Sayang';
    s.targetBand = +fd.get('targetBand') || 7;
    s.targetDate = fd.get('targetDate') || s.targetDate;
    s.newPerDay = clamp(+fd.get('newPerDay') || 0, 0, 50);
    s.freeze = clamp(+fd.get('freeze') || 0, 0, 3);
    s.direction = fd.get('direction');
    s.rewardDays = clamp(+fd.get('rewardDays') || 30, 1, 365);
    s.rewardText = fd.get('rewardText').trim();
    save(); render(); toast('Pengaturan tersimpan.');
  },
};

const CHANGES = {
  preview: (el) => {
    const f = el.files[0], p = $('#prev');
    if (!f || !p) return;
    p.innerHTML = `<img src="${URL.createObjectURL(f)}" alt="">`;
  },
  import: async (el) => {
    const f = el.files[0];
    el.value = '';
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!data?.state || !Array.isArray(data.state.words)) throw new Error('format');
      if (!confirm(`Pulihkan backup dari ${data.exported?.slice(0, 10) || '?'}?\nData di HP ini akan DIGANTI.`)) return;
      const d = defaults();
      S = { ...d, ...data.state, settings: { ...d.settings, ...data.state.settings } };
      await idb.clear();
      for (const p of data.photos || []) await idb.put(p);
      photoCache.clear();
      save(); UI.tab = 'home'; render(); toast('Data berhasil dipulihkan.');
    } catch (e) { toast('File backup tidak valid.'); }
  },
};

/* ---------- event delegation ---------- */
document.addEventListener('click', (e) => {
  const o = $('#overlay');
  if (e.target === o && !o.classList.contains('full')) return closeSheet();
  const tabBtn = e.target.closest('#tabs [data-tab]');
  if (tabBtn) return ACTIONS.tab(tabBtn);
  const el = e.target.closest('[data-act]');
  if (el && ACTIONS[el.dataset.act]) { e.preventDefault(); ACTIONS[el.dataset.act](el); }
});
document.addEventListener('submit', (e) => {
  const f = e.target.closest('form[data-form]');
  if (!f) return;
  e.preventDefault();
  FORMS[f.dataset.form]?.(f, new FormData(f));
});
document.addEventListener('change', (e) => { const el = e.target.closest('[data-change]'); if (el) CHANGES[el.dataset.change]?.(el); });
document.addEventListener('input', (e) => {
  if (e.target.dataset.input === 'search') { UI.q = e.target.value; $('#wordlist').innerHTML = wordListHTML(); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#overlay').hidden && !Q) closeSheet(); });

/* ---------- render ---------- */
let lastDay = today();
function render() {
  ensureTodayNew();
  $('#view').innerHTML = VIEWS[UI.tab]();
  document.querySelectorAll('#tabs [data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === UI.tab));
  loadPhotos();
}
// Ganti hari saat aplikasi masih terbuka (mis. lewat tengah malam)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && today() !== lastDay && !Q) { lastDay = today(); render(); }
});

document.querySelectorAll('#tabs [data-ic]').forEach((s) => { s.outerHTML = I(s.dataset.ic); });
render();
setTimeout(maybeOfferInstall, 800); // iPhone: tidak ada event install, tampilkan panduan
navigator.storage?.persist?.();
if ('serviceWorker' in navigator && location.protocol !== 'file:' && location.hostname !== 'localhost') {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
