/* Belajar: peta kursus, Jalur Kalimat, tes penempatan, halaman unit & grammar, latihan.
   app.js memanggil Learn.view() untuk tab "Belajar" dan meneruskan
   data-act / data-form / data-input / data-change berawalan "ln." ke sini. */
(() => {
  'use strict';

  // band = perkiraan setara IELTS (pemetaan CEFR ke IELTS)
  const LEVELS = [
    { level: 1, code: 'A1', band: '< 3', title: 'Dasar', subtitle: 'Kata & kalimat sehari-hari' },
    { level: 2, code: 'A2', band: '3 - 3.5', title: 'Dasar Lanjut', subtitle: 'Cerita, rencana & kebutuhan harian' },
    { level: 3, code: 'B1', band: '4 - 5', title: 'Menengah', subtitle: 'Bekerja, beradaptasi & berpendapat' },
    { level: 4, code: 'B2', band: '5.5 - 6.5', title: 'Menengah Atas', subtitle: 'Bahasa untuk IELTS & tempat kerja' },
    { level: 5, code: 'C1', band: '7 - 8', title: 'Mahir', subtitle: 'Kosakata akademik & strategi band 7' },
  ];
  const STAGE_ORDER = ['A', 'B', 'C', 'D', 'E'];
  const TABS = [['vocab', 'Kosakata', 'book'], ['phrases', 'Frasa', 'letter'], ['grammar', 'Grammar', 'bookOpen'], ['practice', 'Latihan', 'target']];
  const GTABS = [['lesson', 'Materi', 'bookOpen'], ['practice', 'Latihan', 'target']];
  const ASK = {
    choice: 'Pilih jawaban yang tepat',
    fill: 'Isi bagian yang kosong',
    order: 'Susun jadi kalimat',
    fix: 'Perbaiki kalimat ini',
    transform: 'Ubah kalimat ini',
    build: 'Terjemahkan ke bahasa Inggris',
    write: 'Buat kalimat sendiri',
  };
  const KIND = {
    choice: 'Pilihan ganda',
    fill: 'Isian',
    order: 'Susun kata',
    fix: 'Perbaiki kalimat',
    transform: 'Ubah kalimat',
    build: 'Susun terjemahan',
    write: 'Tulis sendiri',
  };
  const PRAISE = ['Benar!', 'Mantap!', 'Tepat sekali!', 'Keren, benar!', 'Pintar!'];
  const POS = { n: 'kata benda', v: 'kata kerja', adj: 'kata sifat', adv: 'kata keterangan', prep: 'kata depan', conj: 'kata sambung', pron: 'kata ganti', det: 'penentu', phr: 'frasa', num: 'bilangan', int: 'seruan' };
  const PASS = 70;            // skor minimal supaya unit/pelajaran tercentang
  const ROW = 100;            // jarak vertikal antar node di peta (px)
  const WAVE = [-0.9, 0.86, -1, 0.94, -0.82, 1]; // posisi kiri/kanan node, -1..1
  const HALF = 92;            // perkiraan setengah lebar jalur, untuk meratakan jarak titik
  const RING = 2 * Math.PI * 34;
  const BLANK = /_{3,}/;

  // status rute disimpan di modul ini saja
  const S = {
    view: 'map',       // 'map' | 'unit' | 'grammar' | 'placement'
    track: 'grammar',  // 'grammar' | 'units' (di peta)
    unit: null,
    tab: 'vocab',
    gLesson: null,
    gTab: 'lesson',
    ex: null,
    pl: null,          // state tes penempatan
    open: {},          // accordion level unit
    gOpen: {},         // accordion tahap Jalur Kalimat
  };

  /* ---------- helper kecil ---------- */
  const I = (n, c) => App.I(n, c);
  const esc = (s) => App.esc(s == null ? '' : s);
  const md = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+?)`/g, '<code>$1</code>');
  const spk = (t, c) => (t ? App.spk(String(t), c || '') : '');
  const fmt = (n) => Number(n || 0).toLocaleString('id-ID');
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const arr = (x) => (Array.isArray(x) ? x : x == null ? [] : [x]);
  const lvNum = (id) => +(/^l(\d+)u/.exec(id || '') || [])[1] || 1;
  const uNum = (id) => +(/u(\d+)$/.exec(id || '') || [])[1] || 0;
  const gNum = (id) => +(/^g(\d+)$/.exec(id || '') || [])[1] || 0;
  const reduced = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const deco = (name, cls) => { try { return window.Deco?.[name]?.(cls) || ''; } catch (e) { return ''; } };
  const later = (fn, ms) => setTimeout(fn, ms || 0);

  // animasi masuk hanya sekali per layar, bukan di setiap render ulang
  const seen = {};
  const once = (slot, key) => (seen[slot] === key ? false : ((seen[slot] = key), true));

  /* ---------- data kurikulum ---------- */
  function levels() {
    const got = (App.content && App.content.levels) || [];
    return LEVELS.map((m) => {
      const L = got.find((x) => x && +x.level === m.level);
      return {
        level: m.level,
        code: (L && L.code) || m.code,
        band: (L && L.band) || m.band,
        title: (L && L.title) || m.title,
        subtitle: (L && L.subtitle) || m.subtitle,
        units: L && Array.isArray(L.units) ? L.units : [],
      };
    });
  }
  const allUnits = () => levels().flatMap((L) => L.units);
  function getUnit(id) {
    if (!id) return null;
    return (App.unit && App.unit(id)) || allUnits().find((u) => u.id === id) || null;
  }
  const exercisesOf = (u) => arr(u && u.grammar && u.grammar.exercises).filter((x) => x && ASK[x.type]);

  function grammarStages() {
    const stages = (App.content && App.content.grammar && App.content.grammar.stages) || [];
    return stages.filter((st) => st && Array.isArray(st.lessons) && st.lessons.length);
  }
  const allGrammarLessons = () => grammarStages().flatMap((st) => st.lessons);
  function getGrammar(id) {
    if (!id) return null;
    return (App.grammarLesson && App.grammarLesson(id)) || allGrammarLessons().find((g) => g.id === id) || null;
  }
  const grammarExercisesOf = (g) => arr(g && g.exercises).filter((x) => x && ASK[x.type]);
  const placementData = () => (App.content && App.content.placement) || null;

  function items(u) {
    if (App.unitItems) {
      const got = App.unitItems(u.id);
      if (Array.isArray(got)) return got;
    }
    const g = u.grammar || {};
    return [...arr(u.vocab), ...arr(u.phrases), ...arr(g.drill)]
      .filter((x) => x && x.en)
      .map((x) => ({ id: App.courseCardId(u.id, x.en), unit: u.id, en: x.en }));
  }
  const cardById = (id) => (App.cardState ? App.cardState(id) : Store.get('cards', id)) || null;
  const cardOf = (unitId, en) => cardById(App.courseCardId(unitId, en));
  const knownIds = (u) => items(u).filter((it) => { const c = cardById(it.id); return c?.intro && !c.mastered; }).map((it) => it.id);
  const lesson = (id) => Store.get('lessons', id) || null;

  function status(rec) {
    if (!rec || (!rec.intro && !rec.mastered)) return ['none', 'belum'];
    if (rec.mastered || (rec.box || 0) >= 4) return ['master', 'dikuasai'];
    if (rec.intro === App.today() && !rec.box && !rec.right && !rec.wrong) return ['new', 'baru'];
    return ['learn', 'dipelajari'];
  }

  // statistik per unit di-cache selama satu kali render
  let memo = null;
  function stats(id) {
    if (memo && memo.has(id)) return memo.get(id);
    let s = null;
    try { s = App.unitStats(id); } catch (e) { s = null; }
    s = { total: 0, introduced: 0, mastered: 0, due: 0, skipped: 0, ...(s || {}) };
    if (memo) memo.set(id, s);
    return s;
  }

  // unit tempat antrean kartu baru sedang berada (sama dengan logika antrean di app.js)
  function currentUnitId() {
    const ids = allUnits().map((u) => u.id);
    const start = Store.settings().startUnit;
    if (!ids.length) return start || null;
    for (let i = Math.max(0, ids.indexOf(start)); i < ids.length; i++) {
      const s = stats(ids[i]);
      if (s.introduced < s.total) return ids[i];
    }
    return ids[ids.length - 1];
  }

  function currentGrammarId() {
    const list = allGrammarLessons();
    if (!list.length) return null;
    const startStage = Store.settings().startStage || 'A';
    const startIdx = Math.max(0, STAGE_ORDER.indexOf(startStage));
    const fromStart = list.find((g) => STAGE_ORDER.indexOf(g.stage) >= startIdx && !lesson(g.id)?.done);
    return (fromStart || list.find((g) => !lesson(g.id)?.done) || list[list.length - 1]).id;
  }

  /* ---------- navigasi ---------- */
  function toTop() {
    window.scrollTo(0, 0);
  }
  function toSeg(force) {
    const a = document.querySelector('.ln-seg-anchor');
    if (!a) return;
    const y = Math.max(0, a.getBoundingClientRect().top + window.scrollY - 10);
    if (force ? Math.abs(window.scrollY - y) > 4 : window.scrollY > y) {
      window.scrollTo({ top: y, behavior: reduced() ? 'auto' : 'smooth' });
    }
  }
  function markRead(id) {
    if (!id) return;
    const l = lesson(id);
    if (!l || !l.read) Store.patch('lessons', id, { read: true });
  }
  function ensureLearnTab() {
    const v = document.getElementById('view');
    if (v && !v.classList.contains('view-learn') && App.go) App.go('learn');
  }
  function openUnit(id, tab) {
    if (!id) return;
    S.view = 'unit';
    S.track = 'units';
    S.unit = id;
    S.tab = TABS.some((t) => t[0] === tab) ? tab : 'vocab';
    if (S.tab === 'grammar') markRead(id);
    App.render();
    ensureLearnTab();
    toTop();
  }
  function openGrammar(id, tab) {
    if (!id) return;
    S.view = 'grammar';
    S.track = 'grammar';
    S.gLesson = id;
    S.gTab = GTABS.some((t) => t[0] === tab) ? tab : 'lesson';
    markRead(id);
    App.render();
    ensureLearnTab();
    toTop();
  }
  function openPlacement() {
    const p = placementData();
    if (!p || !p.questions?.length) return App.toast('Soal tes penempatan belum tersedia.');
    S.view = 'placement';
    S.pl = { i: 0, phase: 'q', pick: null, res: [], run: Date.now() };
    App.render();
    ensureLearnTab();
    toTop();
  }
  function toMap(forceTrack) {
    const fromU = S.view === 'unit' ? S.unit : null;
    const fromG = S.view === 'grammar' ? S.gLesson : null;
    S.view = 'map';
    if (forceTrack) S.track = forceTrack;
    if (fromU) S.open[lvNum(fromU)] = true;
    if (fromG) {
      const g = getGrammar(fromG);
      if (g) S.gOpen[g.stage] = true;
    }
    App.render();
    const sel = fromU ? `.ln-node[data-u="${fromU}"]` : fromG ? `.ln-node[data-g="${fromG}"]` : null;
    const n = sel && document.querySelector(sel);
    if (n) n.scrollIntoView({ block: 'center' });
    else toTop();
  }
  function setTab(t) {
    if (!TABS.some((x) => x[0] === t)) return;
    S.tab = t;
    if (t === 'grammar') markRead(S.unit);
    App.render();
    toSeg();
  }
  function setGTab(t) {
    if (!GTABS.some((x) => x[0] === t)) return;
    S.gTab = t;
    App.render();
    toSeg();
  }

  /* ---------- view ---------- */
  function view() {
    keepFocus();
    memo = new Map();
    try {
      if (!App.content) return loadingHTML();
      if (S.view === 'placement') {
        if (placementData()) return placementHTML();
        S.view = 'map';
      }
      if (S.view === 'grammar') {
        const g = getGrammar(S.gLesson);
        if (g) return grammarPageHTML(g);
        S.view = 'map';
      }
      if (S.view === 'unit') {
        const u = getUnit(S.unit);
        if (u) return unitHTML(u);
        S.view = 'map';
      }
      return mapHTML();
    } finally {
      memo = null;
    }
  }
  const enterFx = (key) => (once('root', key) || !document.querySelector('#view .ln-root') ? ' ln-in' : '');

  // render ulang dari luar (mis. sinkron) jangan sampai membuang fokus input jawaban
  function keepFocus() {
    const a = document.activeElement;
    if (!a || !a.closest?.('.ln-root')) return;
    const key = a.dataset?.focusKey || (a.name === 'ans' ? 'ans' : null);
    if (!key) return;
    const s = a.selectionStart, e = a.selectionEnd;
    later(() => {
      const sel = key === 'ans' ? '.ln-root [name="ans"]' : `.ln-root [data-focus-key="${key}"]`;
      const n = document.querySelector(sel);
      if (!n || document.activeElement === n) return;
      n.focus({ preventScroll: true });
      try { n.setSelectionRange(s, e); } catch (err) { /* abaikan */ }
    });
  }

  function loadingHTML() {
    return `<div class="ln-root ln-loading">
      <div class="ln-load">
        <div class="ln-load-m bob">${App.mascot('sleepy')}</div>
        <p class="ln-hand">Sebentar ya...</p>
        <p class="ln-load-t">Materi belajarnya lagi disiapkan.</p>
        <div class="ln-load-dots" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
      </div>
    </div>`;
  }
  const emptyHTML = (msg) => `<div class="ln-empty"><div class="ln-empty-m">${App.mascot('sleepy')}</div><p>${esc(msg)}</p></div>`;

  /* ---------- peta utama (Jalur Kalimat + Unit Kosakata) ---------- */
  function mapHTML() {
    const stages = grammarStages();
    const hasGrammar = stages.length > 0;
    const track = hasGrammar ? S.track : 'units';
    const pl = placementData();
    const plDone = Store.settings().placement;
    const gAll = allGrammarLessons();
    const gDone = gAll.filter((g) => lesson(g.id)?.done).length;
    const uAll = allUnits();
    const uDone = uAll.filter((u) => lesson(u.id)?.done).length;

    const plBanner = pl && !plDone ? `<section class="ln-place-banner">
      <div class="ln-place-b-ic">${I('target', 'lg')}</div>
      <div class="ln-place-b-t">
        <p class="ln-hand">Baru mulai di sini?</p>
        <b>${esc(pl.title || 'Tes penempatan')} (${pl.questions.length} soal)</b>
        <span>Biar langsung mulai di unit dan tahap Jalur Kalimat yang pas, tanpa mengulang yang sudah kamu bisa.</span>
      </div>
      <button class="btn" data-act="ln.placeStart">${I('sparkle')} Mulai tes</button>
    </section>` : '';

    const trackBar = hasGrammar ? `<nav class="ln-track" role="tablist" aria-label="Pilih jalur belajar">
      <button class="ln-track-btn${track === 'grammar' ? ' is-on' : ''}" data-act="ln.track" data-track="grammar" role="tab" aria-selected="${track === 'grammar'}">
        ${I('pencil', 'sm')}<span>Jalur Kalimat</span><small>${gDone}/${gAll.length}</small>
      </button>
      <button class="ln-track-btn${track === 'units' ? ' is-on' : ''}" data-act="ln.track" data-track="units" role="tab" aria-selected="${track === 'units'}">
        ${I('book', 'sm')}<span>Unit Kosakata</span><small>${uDone}/${uAll.length}</small>
      </button>
    </nav>` : '';

    return `<div class="ln-root ln-mapwrap${enterFx('map:' + track)}">
      ${plBanner}
      ${trackBar}
      ${track === 'grammar' ? grammarMapHTML(stages, gAll, gDone, pl, plDone) : unitsMapHTML(pl, plDone)}
    </div>`;
  }

  /* ---------- Jalur Kalimat map ---------- */
  const isStageOpen = (st, curSt) => (S.gOpen[st] != null ? S.gOpen[st] : st === curSt);

  function grammarMapHTML(stages, gAll, gDone, pl, plDone) {
    const curId = currentGrammarId();
    const curG = getGrammar(curId);
    const curSt = curG ? curG.stage : (Store.settings().startStage || 'A');
    const startSt = Store.settings().startStage || 'A';
    const startIdx = Math.max(0, STAGE_ORDER.indexOf(startSt));
    const gOrder = gAll.map((g) => g.id);
    const curIdx = gOrder.indexOf(curId);
    const p = pct(gDone, gAll.length);
    const mySents = Store.all('cards').filter((c) => c.src === 'kalimat').length;

    return `<div class="ln-map">
      <aside class="ln-side">
        <div class="ln-quick">
          <button class="btn" data-act="study">${I('eye')} Hafalan hari ini</button>
          <button class="btn soft" data-act="tab" data-tab="cards">${I('book')} Kartu saya</button>
        </div>
        <section class="ln-hero">
          ${deco('sprig', 'ln-sprig')}
          <div class="ln-hero-top">
            <div>
              <p class="ln-hand">struktur &amp; bikin kalimat sendiri</p>
              <h1 class="ln-h1">Jalur Kalimat</h1>
              <p class="ln-hero-sub">${stages.length} tahap, ${gAll.length} pelajaran · dari dasar sampai IELTS</p>
            </div>
            <div class="ln-hero-m bob">${App.mascot('happy')}</div>
          </div>
          <div class="ln-meter">
            <div class="ln-meter-top"><span><b>${gDone}</b> / ${gAll.length} pelajaran selesai</span><em>${p}%</em></div>
            <div class="ln-bar"><i style="width:${p}%"></i></div>
          </div>
          <div class="ln-hstats">
            <div><b>Tahap ${esc(startSt)}</b><span>mulai sesuai levelmu</span></div>
            <div><b>${mySents}</b><span>kalimat buatanku</span></div>
          </div>
          ${curG ? `<button class="ln-go" data-act="ln.gOpen" data-g="${esc(curG.id)}">
            <span class="ln-go-n">${gNum(curG.id)}</span>
            <span class="ln-go-t"><small>Lanjutkan · Tahap ${esc(curG.stage)}</small><b>${esc(curG.title)}</b></span>
            ${I('chevronRight')}
          </button>` : ''}
          ${pl && plDone ? `<button class="ln-place-retake" data-act="ln.placeStart">${I('repeat', 'sm')} Hasil tes: ${esc(plDone.label || `Tahap ${plDone.stage}`)} (${plDone.score}/${plDone.total}) · Ulangi</button>` : ''}
        </section>
      </aside>
      <div class="ln-levels">${stages.map((st) => stageHTML(st, curId, curSt, startIdx, gOrder, curIdx)).join('')}</div>
    </div>`;
  }

  function stageHTML(st, curId, curSt, startIdx, gOrder, curIdx) {
    const here = st.stage === curSt;
    const open = isStageOpen(st.stage, curSt);
    const stIdx = STAGE_ORDER.indexOf(st.stage);
    const optional = stIdx >= 0 && stIdx < startIdx;
    const done = st.lessons.filter((g) => lesson(g.id)?.done).length;
    return `<section class="ln-level${open ? ' is-open' : ''}${here ? ' is-cur' : ''}${optional ? ' is-opt' : ''}">
      <button class="ln-lvhead" data-act="ln.stage" data-stage="${esc(st.stage)}" aria-expanded="${open}">
        <span class="ln-code">${esc(st.stage)}</span>
        <span class="ln-lvtext">
          <small>Tahap ${esc(st.stage)}${st.cefr ? ` · ${esc(st.cefr)}` : ''}${here ? ' · <em>sedang di sini</em>' : optional ? ' · <i>opsional</i>' : ''}</small>
          <b>${esc(st.title)}</b>
          <span>${esc(st.subtitle || '')}</span>
        </span>
        <span class="ln-lvside">
          <span class="ln-lvnum" title="Pelajaran selesai">${I('check', 'sm')}${done}/${st.lessons.length}</span>
          <span class="ln-chev">${I('chevronRight', 'sm')}</span>
        </span>
        <span class="ln-lvbar" aria-hidden="true"><i style="width:${pct(done, st.lessons.length)}%"></i></span>
      </button>
      ${open ? stagePathHTML(st, curId, gOrder, curIdx) : ''}
    </section>`;
  }

  function stagePathHTML(st, curId, gOrder, curIdx) {
    const gs = st.lessons;
    const top = 58;
    const pts = gs.map((g, i) => ({ f: WAVE[i % WAVE.length], y: top + i * ROW }));
    let trail = '';
    for (let i = 0; i < gs.length - 1; i++) {
      const walked = curIdx >= 0 && gOrder.indexOf(gs[i + 1].id) <= curIdx;
      trail += dotsHTML(pts[i], pts[i + 1], walked, i);
    }
    return `<div class="ln-path" style="height:${top * 2 + (gs.length - 1) * ROW}px">
      <div class="ln-trail" aria-hidden="true">${trail}</div>
      ${gs.map((g, i) => grammarNodeHTML(g, pts[i], i, curId)).join('')}
    </div>`;
  }

  function grammarNodeHTML(g, pt, i, curId) {
    const les = lesson(g.id);
    const done = !!(les && les.done);
    const started = !!(les && (les.read || les.last != null));
    const here = g.id === curId;
    const p = done ? 1 : (les && les.best ? les.best / 100 : les && les.read ? 0.35 : 0);
    const cls = ['ln-node', pt.f < 0 ? 'is-l' : 'is-r', done && 'is-done', here && 'is-cur', started && 'is-started'].filter(Boolean).join(' ');
    const n = gNum(g.id);
    const meta = done ? `selesai · ${les.best}%` : les && les.best ? `latihan ${les.best}%` : les && les.read ? 'sudah dibaca' : `${grammarExercisesOf(g).length} latihan`;
    return `<button class="${cls}" style="--f:${pt.f};top:${pt.y}px;--d:${i}" data-act="ln.gOpen" data-g="${esc(g.id)}" aria-label="Pelajaran ${n}: ${esc(g.title)}">
      <span class="ln-disc">
        <svg class="ln-ring" viewBox="0 0 76 76" aria-hidden="true"><circle cx="38" cy="38" r="34"/>${p > 0
          ? `<circle class="ln-ring-v" cx="38" cy="38" r="34" stroke-dasharray="${RING.toFixed(2)}" stroke-dashoffset="${(RING * (1 - p)).toFixed(2)}"/>` : ''}</svg>
        <b>${n}</b>
        ${done ? `<i class="ln-ok">${I('check', 'sm')}</i>` : ''}
      </span>
      <span class="ln-label">
        ${here ? `<span class="ln-here"><span class="ln-here-m">${App.mascot('happy')}</span>Kamu di sini</span>` : ''}
        <b>${esc(g.title)}</b>
        ${g.titleEn ? `<small>${esc(g.titleEn)}</small>` : ''}
        <em>${esc(meta)}</em>
      </span>
    </button>`;
  }

  /* ---------- Unit Kosakata map ---------- */
  function unitsMapHTML(pl, plDone) {
    const lv = levels();
    const cur = currentUnitId();
    const curLv = lvNum(cur);
    const curU = getUnit(cur);
    const order = allUnits().map((u) => u.id);
    const curIdx = order.indexOf(cur);
    let total = 0, intro = 0, done = 0;
    for (const id of order) {
      const s = stats(id);
      total += s.total;
      intro += s.introduced;
      if (lesson(id)?.done) done++;
    }
    const p = pct(intro, total);
    const meta = lv[curLv - 1] || lv[0];
    return `<div class="ln-map">
      <aside class="ln-side">
        <div class="ln-quick">
          <button class="btn" data-act="study">${I('eye')} Hafalan hari ini</button>
          <button class="btn soft" data-act="tab" data-tab="cards">${I('book')} Kartu saya</button>
        </div>
        <section class="ln-hero">
          ${deco('sprig', 'ln-sprig')}
          <div class="ln-hero-top">
            <div>
              <p class="ln-hand">menuju IELTS band 7</p>
              <h1 class="ln-h1">Unit Kosakata</h1>
              <p class="ln-hero-sub">5 level, 60 unit, dari A1 sampai C1</p>
            </div>
            <div class="ln-hero-m bob">${App.mascot('happy')}</div>
          </div>
          <div class="ln-meter">
            <div class="ln-meter-top"><span><b>${fmt(intro)}</b> / ${fmt(total)} kartu dikenalkan</span><em>${p}%</em></div>
            <div class="ln-bar"><i style="width:${p}%"></i></div>
          </div>
          <div class="ln-hstats">
            <div><b>${done}<small>/${order.length}</small></b><span>latihan unit lulus</span></div>
            <div><b>${esc(meta.code)}</b><span>level ${meta.level} · setara IELTS ${esc(meta.band)}</span></div>
          </div>
          ${curU ? `<button class="ln-go" data-act="ln.open" data-u="${esc(cur)}">
            <span class="ln-go-n">${uNum(cur)}</span>
            <span class="ln-go-t"><small>Lanjutkan unit</small><b>${esc(curU.title)}</b></span>
            ${I('chevronRight')}
          </button>` : ''}
          ${pl && plDone ? `<button class="ln-place-retake" data-act="ln.placeStart">${I('repeat', 'sm')} Hasil tes: ${esc(plDone.label || `Tahap ${plDone.stage}`)} (${plDone.score}/${plDone.total}) · Ulangi</button>` : ''}
        </section>
      </aside>
      <div class="ln-levels">${lv.map((L) => levelHTML(L, cur, curLv, order, curIdx)).join('')}</div>
    </div>`;
  }

  const isOpen = (L, curLv) => (S.open[L] != null ? S.open[L] : L === curLv);

  function levelHTML(L, cur, curLv, order, curIdx) {
    const ready = L.units.length > 0;
    const here = L.level === curLv;
    const open = ready && isOpen(L.level, curLv);
    const lvMastered = ready && App.isLevelMastered?.(L.level);
    let intro = 0, total = 0, done = 0;
    for (const u of L.units) {
      const s = stats(u.id);
      intro += s.introduced;
      total += s.total;
      if (lesson(u.id)?.done) done++;
    }
    return `<section class="ln-level${open ? ' is-open' : ''}${here ? ' is-cur' : ''}${ready ? '' : ' is-soon'}${lvMastered ? ' is-mastered' : ''}">
      <button class="ln-lvhead" ${ready ? `data-act="ln.lvl" data-level="${L.level}" aria-expanded="${open}"` : 'disabled'}>
        <span class="ln-code">${esc(L.code)}</span>
        <span class="ln-lvtext">
          <small>Level ${L.level} · IELTS ${esc(L.band)}${here ? ' · <em>sedang di sini</em>' : lvMastered ? ' · <i>dikuasai</i>' : ''}</small>
          <b>${esc(L.title)}</b>
          <span>${esc(L.subtitle)}</span>
        </span>
        <span class="ln-lvside">${ready
          ? `<span class="ln-lvnum" title="Unit selesai">${I('check', 'sm')}${done}/${L.units.length}</span><span class="ln-chev">${I('chevronRight', 'sm')}</span>`
          : '<span class="ln-soon">segera</span>'}</span>
        ${ready ? `<span class="ln-lvbar" aria-hidden="true"><i style="width:${pct(intro, total)}%"></i></span>` : ''}
      </button>
      ${open ? `${levelMasterBarHTML(L, lvMastered)}${pathHTML(L, cur, order, curIdx)}` : ''}
    </section>`;
  }

  function levelMasterBarHTML(L, lvMastered) {
    return `<div class="ln-lv-master">
      <span>${lvMastered
        ? `${I('check', 'sm')} Semua kartu Level ${L.level} ditandai dikuasai (tidak masuk setoran).`
        : `Sudah hafal semua kosakata Level ${L.level}? Lewati dari setoran.`}</span>
      ${lvMastered
        ? `<button class="btn ghost ln-mbtn" data-act="ln.unmasterLv" data-level="${L.level}">${I('reset', 'sm')} Batal kuasai</button>`
        : `<button class="btn soft ln-mbtn" data-act="ln.masterLv" data-level="${L.level}">${I('check', 'sm')} Sudah kuasai Level ${L.level}</button>`}
    </div>`;
  }

  function pathHTML(L, cur, order, curIdx) {
    const us = L.units;
    const top = 58;
    const pts = us.map((u, i) => ({ f: WAVE[i % WAVE.length], y: top + i * ROW }));
    let trail = '';
    for (let i = 0; i < us.length - 1; i++) {
      const walked = curIdx >= 0 && order.indexOf(us[i + 1].id) <= curIdx;
      trail += dotsHTML(pts[i], pts[i + 1], walked, i);
    }
    return `<div class="ln-path" style="height:${top * 2 + (us.length - 1) * ROW}px">
      <div class="ln-trail" aria-hidden="true">${trail}</div>
      ${us.map((u, i) => nodeHTML(u, pts[i], i, cur)).join('')}
    </div>`;
  }

  // titik-titik jalur di sepanjang kurva bezier, jaraknya dibuat rata
  function dotsHTML(a, b, walked, i) {
    const k = (b.y - a.y) * 0.55;
    const at = (t) => {
      const m = 1 - t, s = t * t * (3 - 2 * t);
      return [a.f + (b.f - a.f) * s, m * m * m * a.y + 3 * m * m * t * (a.y + k) + 3 * m * t * t * (b.y - k) + t * t * t * b.y];
    };
    const N = 40, pts = [at(0)], len = [0];
    for (let j = 1; j <= N; j++) {
      const p = at(j / N), q = pts[j - 1];
      pts.push(p);
      len.push(len[j - 1] + Math.hypot((p[0] - q[0]) * HALF, p[1] - q[1]));
    }
    const total = len[N], skip = 47, span = total - 2 * skip;
    const n = Math.max(1, Math.round(span / 13));
    let out = '';
    for (let c = 0, j = 1; c <= n; c++) {
      const d = skip + (span * c) / n;
      while (j < N && len[j] < d) j++;
      const r = (d - len[j - 1]) / (len[j] - len[j - 1] || 1);
      const f = pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * r;
      const y = pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * r;
      out += `<i style="--f:${f.toFixed(3)};top:${y.toFixed(1)}px"></i>`;
    }
    return `<span class="${walked ? 'is-walked' : ''}" style="--d:${i}">${out}</span>`;
  }

  function nodeHTML(u, pt, i, cur) {
    const s = stats(u.id), les = lesson(u.id);
    const p = s.total ? s.introduced / s.total : 0;
    const here = u.id === cur, done = !!(les && les.done);
    const mastered = App.isUnitMastered?.(u.id);
    const cls = ['ln-node', pt.f < 0 ? 'is-l' : 'is-r', (done || mastered) && 'is-done', here && 'is-cur', s.introduced && 'is-started'].filter(Boolean).join(' ');
    const n = uNum(u.id);
    const meta = mastered ? ['sudah dikuasai'] : [`${s.introduced}/${s.total} kartu`];
    if (les && les.best) meta.push(`latihan ${les.best}%`);
    return `<button class="${cls}" style="--f:${pt.f};top:${pt.y}px;--d:${i}" data-act="ln.open" data-u="${esc(u.id)}" aria-label="Unit ${n}: ${esc(u.title)}">
      <span class="ln-disc">
        <svg class="ln-ring" viewBox="0 0 76 76" aria-hidden="true"><circle cx="38" cy="38" r="34"/>${p > 0
          ? `<circle class="ln-ring-v" cx="38" cy="38" r="34" stroke-dasharray="${RING.toFixed(2)}" stroke-dashoffset="${(RING * (1 - p)).toFixed(2)}"/>` : ''}</svg>
        <b>${n}</b>
        ${done || mastered ? `<i class="ln-ok">${I('check', 'sm')}</i>` : ''}
      </span>
      <span class="ln-label">
        ${here ? `<span class="ln-here"><span class="ln-here-m">${App.mascot('happy')}</span>Kamu di sini</span>` : ''}
        <b>${esc(u.title)}</b>
        ${u.titleEn ? `<small>${esc(u.titleEn)}</small>` : ''}
        <em>${meta.join(' · ')}</em>
      </span>
    </button>`;
  }

  /* ---------- halaman unit ---------- */
  function unitHTML(u) {
    const L = lvNum(u.id);
    const lv = levels()[L - 1] || levels()[0];
    const n = uNum(u.id), s = stats(u.id), les = lesson(u.id) || {};
    const here = currentUnitId() === u.id;
    const mastered = App.isUnitMastered?.(u.id);
    const known = knownIds(u);
    const list = allUnits(), idx = list.findIndex((x) => x.id === u.id);
    const prev = list[idx - 1], next = list[idx + 1];
    const tab = TABS.some((t) => t[0] === S.tab) ? S.tab : 'vocab';
    const panelIn = once('panel', `${u.id}:${tab}`);
    const p = pct(s.introduced, s.total);
    const tried = les.last != null;
    const mark = { grammar: les.read, practice: les.done };
    return `<div class="ln-root ln-unit${enterFx('unit:' + u.id)}">
      <div class="ln-topbar">
        <button class="ln-back" data-act="ln.back">${I('chevronRight', 'sm')}<span>Peta</span></button>
        <span class="ln-crumb">${esc(lv.code)} · Unit ${n} dari ${lv.units.length || 12}</span>
      </div>
      <header class="ln-uhead">
        <div class="ln-uhead-main">
          <p class="ln-hand">Level ${L} · ${esc(lv.title)}</p>
          <h1 class="ln-title">${esc(u.title)}</h1>
          ${u.titleEn ? `<p class="ln-title-en">${esc(u.titleEn)}</p>` : ''}
          ${u.goal ? `<p class="ln-goal">${I('target', 'sm')}<span><b>Target:</b> ${md(u.goal)}</span></p>` : ''}
        </div>
        ${u.tip ? `<aside class="ln-tip"><span class="ln-tip-tag">${I('pencil', 'sm')} Catatan dari guru</span><p>${md(u.tip)}</p></aside>` : ''}
      </header>
      <div class="ln-ustats">
        <div class="ln-uring" aria-hidden="true">
          <svg class="ln-ring" viewBox="0 0 76 76"><circle cx="38" cy="38" r="34"/>${p ? `<circle class="ln-ring-v" cx="38" cy="38" r="34" stroke-dasharray="${RING.toFixed(2)}" stroke-dashoffset="${(RING * (1 - p / 100)).toFixed(2)}"/>` : ''}</svg>
          <b>${p}<small>%</small></b>
        </div>
        <div class="ln-ustat"><b>${s.introduced}<small>/${s.total}</small></b><span>kartu dikenalkan</span></div>
        <div class="ln-ustat"><b>${s.mastered}</b><span>dikuasai</span></div>
        <div class="ln-ustat${les.done ? ' is-ok' : ''}"><b>${tried ? `${les.best || 0}<small>%</small>` : '–'}</b><span>${les.done ? 'latihan lulus' : 'skor latihan'}</span></div>
      </div>
      <div class="ln-uacts">
        ${mastered
          ? `<p class="ln-curpill">${I('check', 'sm')} Unit ini sudah dikuasai · tidak masuk setoran</p>
             <button class="btn ghost" data-act="ln.unmasterU" data-u="${esc(u.id)}">${I('reset')} Batal kuasai</button>`
          : `${here
              ? `<p class="ln-curpill">${I('pin', 'sm')} Kartu baru harianmu sedang diambil dari unit ini</p>`
              : `<button class="btn soft" data-act="ln.start" data-u="${esc(u.id)}">${I('pin')} Mulai unit ini sekarang</button>`}
             <button class="btn" data-act="ln.study" data-u="${esc(u.id)}"${known.length ? '' : ' disabled'}>${I('eye')} Hafalkan unit ini${known.length ? `<small class="ln-btn-n">${known.length}</small>` : ''}</button>`}
      </div>
      ${mastered ? '' : `<div class="ln-umaster-row">
        <button class="ln-link" data-act="ln.masterU" data-u="${esc(u.id)}">${I('check', 'sm')} Sudah kuasai unit ini (lewati dari setoran)</button>
      </div>`}
      ${!mastered && !known.length ? `<p class="ln-hint">${here
        ? 'Kartu unit ini akan muncul sedikit demi sedikit di hafalan harian.'
        : 'Belum ada kartu dari unit ini. Tekan <b>Mulai unit ini sekarang</b> supaya kartunya masuk ke hafalan harian.'}</p>` : ''}
      <div class="ln-seg-anchor"></div>
      <nav class="ln-seg" role="tablist" aria-label="Bagian unit">
        ${TABS.map(([k, label, ic]) => `<button class="ln-segbtn${k === tab ? ' is-on' : ''}" data-act="ln.tab" data-t="${k}" role="tab" aria-selected="${k === tab}">
          ${I(ic, 'sm')}<span>${label}</span>${mark[k] ? `<i class="ln-segok">${I('check', 'sm')}</i>` : ''}
        </button>`).join('')}
      </nav>
      <section class="ln-panel ln-panel-${tab}${panelIn ? ' is-in' : ''}">${panelHTML(u, tab)}</section>
      <nav class="ln-unav" aria-label="Unit lain">
        ${prev ? `<button class="ln-unav-b" data-act="ln.open" data-u="${esc(prev.id)}" data-t="${tab}">${I('chevronRight', 'sm')}<span><small>Sebelumnya</small><b>${esc(prev.title)}</b></span></button>` : '<span></span>'}
        ${next ? `<button class="ln-unav-b is-next" data-act="ln.open" data-u="${esc(next.id)}" data-t="${tab}"><span><small>Berikutnya</small><b>${esc(next.title)}</b></span>${I('chevronRight', 'sm')}</button>` : ''}
      </nav>
    </div>`;
  }

  function panelHTML(u, tab) {
    if (tab === 'phrases') return phrasesHTML(u);
    if (tab === 'grammar') return grammarHTML(u);
    if (tab === 'practice') return practiceHTML('unit', u.id, (u.grammar && u.grammar.title) || u.title, exercisesOf(u));
    return vocabHTML(u);
  }

  const badge = (rec) => {
    const [k, t] = status(rec);
    return `<span class="ln-st is-${k}">${t}</span>`;
  };

  function vocabHTML(u) {
    const list = arr(u.vocab);
    if (!list.length) return emptyHTML('Kosakata unit ini belum tersedia.');
    return `<p class="ln-count-line"><b>${list.length}</b> kata · ketuk ${I('speaker', 'sm')} untuk mendengar</p>
    <ul class="ln-vlist">${list.map((v, i) => `<li class="ln-vcard" style="--d:${Math.min(i, 14)}">
      <div class="ln-vtop">
        <div class="ln-vword"><b class="ln-en">${esc(v.en)}</b>${v.pos ? `<abbr class="ln-pos" title="${esc(POS[v.pos] || v.pos)}">${esc(v.pos)}</abbr>` : ''}${spk(v.en)}</div>
        ${badge(cardOf(u.id, v.en))}
      </div>
      <p class="ln-arti">${esc(v.arti)}</p>
      ${v.ex ? `<div class="ln-ex"><p><span>${esc(v.ex)}</span>${spk(v.ex)}</p>${v.exArti ? `<small>${esc(v.exArti)}</small>` : ''}</div>` : ''}
    </li>`).join('')}</ul>`;
  }

  function phrasesHTML(u) {
    const list = arr(u.phrases);
    if (!list.length) return emptyHTML('Frasa unit ini belum tersedia.');
    return `<p class="ln-count-line"><b>${list.length}</b> frasa siap pakai</p>
    <ul class="ln-vlist ln-plist">${list.map((p, i) => `<li class="ln-vcard ln-pcard" style="--d:${Math.min(i, 14)}">
      <div class="ln-vtop">
        <div class="ln-vword"><b class="ln-en">${esc(p.en)}</b>${spk(p.en)}</div>
        ${badge(cardOf(u.id, p.en))}
      </div>
      <p class="ln-arti">${esc(p.arti)}</p>
      ${p.note ? `<p class="ln-note">${I('sparkle', 'sm')}<span>${md(p.note)}</span></p>` : ''}
    </li>`).join('')}</ul>`;
  }

  function grammarHTML(u) {
    const g = u.grammar;
    if (!g) return emptyHTML('Materi grammar unit ini belum tersedia.');
    const t = g.table;
    const hasTable = t && Array.isArray(t.head) && Array.isArray(t.rows) && t.rows.length;
    const exs = arr(g.examples), mis = arr(g.mistakes), drill = arr(g.drill);
    return `<article class="ln-gram">
      <h2 class="ln-gtitle">${esc(g.title || 'Grammar')}</h2>
      ${g.summary ? `<div class="ln-summary">${I('sparkle')}<p>${md(g.summary)}</p></div>` : ''}
      <div class="ln-explain">${arr(g.explain).map((x) => `<p>${md(x)}</p>`).join('')}</div>
      ${hasTable ? `<div class="ln-tablewrap"><table class="ln-table">
        <thead><tr>${t.head.map((h) => `<th>${md(h)}</th>`).join('')}</tr></thead>
        <tbody>${t.rows.map((r) => `<tr>${arr(r).map((c) => `<td>${md(c)}</td>`).join('')}</tr>`).join('')}</tbody>
      </table></div>` : ''}
      ${exs.length ? `<h3 class="ln-h3">${I('bookOpen', 'sm')} Contoh kalimat</h3>
      <ul class="ln-exlist">${exs.map((x) => `<li><div><p>${esc(x.en)}</p><small>${esc(x.arti)}</small></div>${spk(x.en)}</li>`).join('')}</ul>` : ''}
      ${mis.length ? `<h3 class="ln-h3">${I('alert', 'sm')} Kesalahan yang sering terjadi</h3>
      <ul class="ln-mist">${mis.map((m) => `<li>
        <p class="ln-bad">${I('x', 'sm')}<s>${esc(m.wrong)}</s></p>
        <p class="ln-good">${I('check', 'sm')}<span>${esc(m.right)}</span>${spk(m.right)}</p>
        ${m.note ? `<p class="ln-mnote">${md(m.note)}</p>` : ''}
      </li>`).join('')}</ul>` : ''}
      ${drill.length ? `<h3 class="ln-h3">${I('couple', 'sm')} Kalimat setoran</h3>
      <p class="ln-sub">Kalimat ini akan jadi kartu setoran. Coba ucapkan versi Inggrisnya.</p>
      <ol class="ln-drill">${drill.map((d) => `<li>
        <p class="ln-did">${esc(d.arti)}</p>
        <p class="ln-den"><span>${esc(d.en)}</span>${spk(d.en)}</p>
      </li>`).join('')}</ol>` : ''}
      ${exercisesOf(u).length ? `<button class="btn big ln-gcta" data-act="ln.tab" data-t="practice">${I('target')} Lanjut ke latihan</button>` : ''}
    </article>`;
  }

  /* ---------- halaman pelajaran Jalur Kalimat ---------- */
  function grammarPageHTML(g) {
    const list = allGrammarLessons();
    const idx = list.findIndex((x) => x.id === g.id);
    const prev = list[idx - 1], next = list[idx + 1];
    const les = lesson(g.id) || {};
    const tab = GTABS.some((t) => t[0] === S.gTab) ? S.gTab : 'lesson';
    const panelIn = once('panel', `${g.id}:${tab}`);
    const exList = grammarExercisesOf(g);
    const links = arr(g.links).filter(Boolean);
    const mark = { lesson: les.read, practice: les.done };

    return `<div class="ln-root ln-unit ln-gpage${enterFx('grammar:' + g.id)}">
      <div class="ln-topbar">
        <button class="ln-back" data-act="ln.back">${I('chevronRight', 'sm')}<span>Jalur Kalimat</span></button>
        <span class="ln-crumb">Tahap ${esc(g.stage)} · Pelajaran ${gNum(g.id)} dari ${list.length}</span>
      </div>
      <header class="ln-uhead">
        <div class="ln-uhead-main">
          <p class="ln-hand">Tahap ${esc(g.stage)} · ${esc(g.stageTitle || '')}${g.cefr ? ` · ${esc(g.cefr)}` : ''}</p>
          <h1 class="ln-title">${esc(g.title)}</h1>
          ${g.titleEn ? `<p class="ln-title-en">${esc(g.titleEn)}</p>` : ''}
          ${g.goal ? `<p class="ln-goal">${I('target', 'sm')}<span><b>Target:</b> ${md(g.goal)}</span></p>` : ''}
          ${links.length ? `<div class="ln-links">
            <span class="ln-links-lbl">${I('book', 'sm')} Dipakai di unit:</span>
            ${links.map((uid) => {
              const u = getUnit(uid);
              return `<button class="ln-linkchip" data-act="ln.open" data-u="${esc(uid)}" data-t="grammar">${esc(uid)}${u ? ` · ${esc(u.title)}` : ''}</button>`;
            }).join('')}
          </div>` : ''}
        </div>
      </header>
      <div class="ln-seg-anchor"></div>
      <nav class="ln-seg ln-seg-2" role="tablist" aria-label="Bagian pelajaran">
        ${GTABS.map(([k, label, ic]) => `<button class="ln-segbtn${k === tab ? ' is-on' : ''}" data-act="ln.gtab" data-t="${k}" role="tab" aria-selected="${k === tab}">
          ${I(ic, 'sm')}<span>${label}</span>${mark[k] ? `<i class="ln-segok">${I('check', 'sm')}</i>` : ''}
        </button>`).join('')}
      </nav>
      <section class="ln-panel ln-panel-${tab}${panelIn ? ' is-in' : ''}">
        ${tab === 'practice' ? practiceHTML('grammar', g.id, g.title, exList) : grammarLessonBodyHTML(g, exList)}
      </section>
      <nav class="ln-unav" aria-label="Pelajaran lain">
        ${prev ? `<button class="ln-unav-b" data-act="ln.gOpen" data-g="${esc(prev.id)}" data-t="lesson">${I('chevronRight', 'sm')}<span><small>Sebelumnya</small><b>${gNum(prev.id)}. ${esc(prev.title)}</b></span></button>` : '<span></span>'}
        ${next ? `<button class="ln-unav-b is-next" data-act="ln.gOpen" data-g="${esc(next.id)}" data-t="lesson"><span><small>Berikutnya</small><b>${gNum(next.id)}. ${esc(next.title)}</b></span>${I('chevronRight', 'sm')}</button>` : ''}
      </nav>
    </div>`;
  }

  function grammarLessonBodyHTML(g, exList) {
    const t = g.table;
    const hasTable = t && Array.isArray(t.head) && Array.isArray(t.rows) && t.rows.length;
    const forms = arr(g.formula), exs = arr(g.examples), mis = arr(g.mistakes);
    return `<article class="ln-gram">
      ${g.summary ? `<div class="ln-summary">${I('sparkle')}<p>${md(g.summary)}</p></div>` : ''}
      <div class="ln-explain">${arr(g.explain).map((x) => `<p>${md(x)}</p>`).join('')}</div>
      ${forms.length ? `<h3 class="ln-h3">${I('list', 'sm')} Rumus kalimat</h3>
      <ul class="ln-formula">${forms.map((f) => `<li>
        <span class="ln-f-lbl">${esc(f.label)}</span>
        <div class="ln-f-main">
          <code class="ln-f-pat">${esc(f.pattern)}</code>
          <p class="ln-f-ex"><span>${esc(f.example)}</span>${spk(f.example)}</p>
        </div>
      </li>`).join('')}</ul>` : ''}
      ${hasTable ? `<div class="ln-tablewrap"><table class="ln-table">
        <thead><tr>${t.head.map((h) => `<th>${md(h)}</th>`).join('')}</tr></thead>
        <tbody>${t.rows.map((r) => `<tr>${arr(r).map((c) => `<td>${md(c)}</td>`).join('')}</tr>`).join('')}</tbody>
      </table></div>` : ''}
      ${exs.length ? `<h3 class="ln-h3">${I('bookOpen', 'sm')} Contoh kalimat</h3>
      <ul class="ln-exlist">${exs.map((x) => `<li><div><p>${esc(x.en)}</p><small>${esc(x.arti)}</small></div>${spk(x.en)}</li>`).join('')}</ul>` : ''}
      ${mis.length ? `<h3 class="ln-h3">${I('alert', 'sm')} Jebakan khas penutur Indonesia</h3>
      <ul class="ln-mist">${mis.map((m) => `<li>
        <p class="ln-bad">${I('x', 'sm')}<s>${esc(m.wrong)}</s></p>
        <p class="ln-good">${I('check', 'sm')}<span>${esc(m.right)}</span>${spk(m.right)}</p>
        ${m.note ? `<p class="ln-mnote">${md(m.note)}</p>` : ''}
      </li>`).join('')}</ul>` : ''}
      ${exList.length ? `<button class="btn big ln-gcta" data-act="ln.gtab" data-t="practice">${I('target')} Lanjut ke latihan (${exList.length} butir)</button>` : ''}
    </article>`;
  }

  /* ---------- latihan (bersama: unit & Jalur Kalimat) ---------- */
  function norm(s) {
    return String(s == null ? '' : s)
      .replace(/[‘’‚‛′´`]/g, "'")
      .replace(/[“”„‟″]/g, '"')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/\s+([,.?!;:])/g, '$1')
      .replace(/[.?!]+$/, '')
      .trim();
  }
  function judge(x, st) {
    if (x.type === 'choice') return st.pick === +x.answer;
    if (x.type === 'order') return norm(st.tiles.map((i) => x.words[i]).join(' ')) === norm(x.answer);
    const v = norm(st.val);
    return !!v && arr(x.answer).some((a) => norm(a) === v);
  }
  function givenText(x, st) {
    if (x.type === 'choice') return st.pick == null ? '' : String(arr(x.options)[st.pick] ?? '');
    if (x.type === 'order') return st.tiles.map((i) => x.words[i]).join(' ');
    return String(st.val || '').trim();
  }
  function rightText(x) {
    if (x.type === 'choice') return String(arr(x.options)[+x.answer] ?? '');
    if (x.type === 'order') return String(x.answer || '');
    return String(arr(x.answer)[0] ?? '');
  }
  const withBlank = (x) => (x.type === 'choice' || x.type === 'fill') && BLANK.test(x.q || '');
  const dropHint = (s) => s.replace(/\s*\([^)]*\)\s*$/, '').trim();
  const fullText = (x) => (withBlank(x) ? dropHint(String(x.q).replace(BLANK, rightText(x))) : rightText(x));
  function fullHTML(x) {
    if (!withBlank(x)) return esc(rightText(x));
    const [a, ...b] = dropHint(String(x.q)).split(BLANK);
    return `${esc(a)}<mark>${esc(rightText(x))}</mark>${esc(b.join('___'))}`;
  }
  function gapHTML(q, fill, cls) {
    if (fill == null) return esc(q).replace(/_{3,}/g, '<span class="ln-gap"></span>');
    return esc(q).replace(BLANK, `<span class="ln-gap is-filled ${cls || ''}">${esc(fill)}</span>`);
  }
  function questionHTML(x) {
    if (x.type === 'order') return `<span class="ln-mq-k">Susun:</span> ${arr(x.words).map(esc).join(' / ')}`;
    if (x.type === 'fix') return `<s>${esc(x.q)}</s>`;
    if (x.type === 'transform') return `<span class="ln-mq-k">${esc(x.task)}:</span> ${esc(x.q)}`;
    if (x.type === 'build') return `<span class="ln-mq-k">Terjemahkan:</span> ${esc(x.q)}`;
    return gapHTML(x.q || '');
  }

  function shuffled(x) {
    const words = arr(x.words), idx = words.map((w, i) => i);
    const target = norm(x.answer);
    for (let tries = 0; tries < 12; tries++) {
      for (let i = idx.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [idx[i], idx[j]] = [idx[j], idx[i]];
      }
      if (idx.length < 2 || norm(idx.map((i) => words[i]).join(' ')) !== target) break;
    }
    return idx;
  }
  function freshItem(x) {
    const count = x.type === 'write' ? Math.max(1, +x.count || 1) : 0;
    return {
      pick: null,
      val: x.type === 'fix' ? String(x.q || '') : '',
      tiles: [],
      pop: false,
      bank: x.type === 'order' ? shuffled(x) : [],
      ok: null,
      given: '',
      writes: Array.from({ length: count }, () => ({ en: '', arti: '', saved: false })),
      checks: x.type === 'write' ? arr(x.checklist).map(() => false) : [],
      showSamples: false,
    };
  }
  function live() {
    if (!S.ex || S.ex.phase !== 'q') return false;
    if (S.ex.kind === 'unit') return S.view === 'unit' && S.ex.targetId === S.unit;
    if (S.ex.kind === 'grammar') return S.view === 'grammar' && S.ex.targetId === S.gLesson;
    return false;
  }

  function focusAnswer() {
    later(() => {
      const el = document.querySelector('.ln-root [name="ans"]');
      if (!el) return;
      el.focus({ preventScroll: true });
      if (el.tagName === 'TEXTAREA') { const n = el.value.length; el.setSelectionRange(n, n); }
    }, 60);
  }
  function startRun(kind, targetId) {
    const isG = kind === 'grammar';
    const obj = isG ? getGrammar(targetId) : getUnit(targetId);
    const list = isG ? grammarExercisesOf(obj) : exercisesOf(obj);
    if (!obj || !list.length) return;
    S.ex = { kind, targetId: obj.id, list, i: 0, res: [], phase: 'q', run: Date.now(), ...freshItem(list[0]) };
    if (isG) S.gTab = 'practice';
    else S.tab = 'practice';
    App.render();
    toSeg(true);
    focusAnswer();
  }
  function grade() {
    const ex = S.ex, x = ex.list[ex.i];
    ex.ok = judge(x, ex);
    ex.given = givenText(x, ex);
    ex.res[ex.i] = { ok: ex.ok, given: ex.given };
    ex.phase = 'fb';
    App.render();
    later(() => {
      document.querySelector('.ln-fb')?.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
      document.querySelector('.ln-next')?.focus({ preventScroll: true });
    }, 40);
  }
  function nextItem() {
    const ex = S.ex;
    if (!ex || ex.phase !== 'fb') return;
    if (ex.i + 1 >= ex.list.length) return finish();
    ex.i++;
    Object.assign(ex, freshItem(ex.list[ex.i]), { phase: 'q' });
    App.render();
    toSeg();
    focusAnswer();
  }
  function finishWrite() {
    const ex = S.ex;
    if (!ex || ex.phase !== 'q') return;
    ex.res[ex.i] = { ok: true, write: true };
    if (ex.i + 1 >= ex.list.length) return finish();
    ex.i++;
    Object.assign(ex, freshItem(ex.list[ex.i]), { phase: 'q' });
    App.render();
    toSeg();
    focusAnswer();
  }
  function finish() {
    const ex = S.ex;
    const autoIdx = ex.list.map((x, i) => (x.type !== 'write' ? i : -1)).filter((i) => i >= 0);
    const n = autoIdx.length;
    const right = autoIdx.filter((i) => ex.res[i] && ex.res[i].ok).length;
    const score = n ? pct(right, n) : 100;
    const prev = lesson(ex.targetId) || {};
    const best = Math.max(+prev.best || 0, score);
    const hasWrite = ex.list.some((x) => x.type === 'write');
    Store.patch('lessons', ex.targetId, {
      read: true,
      last: score,
      best,
      done: best >= PASS,
      ...(hasWrite ? { writeDone: true } : {}),
      at: App.today(),
    });
    Object.assign(ex, { phase: 'done', score, right, autoCount: n, best });
    App.render();
    toSeg();
    if (score >= 80) App.confetti();
  }

  function practiceHTML(kind, targetId, title, list) {
    if (!list.length) return emptyHTML('Latihan untuk materi ini belum tersedia.');
    const ex = S.ex && S.ex.kind === kind && S.ex.targetId === targetId ? S.ex : null;
    if (!ex) return introHTML(kind, targetId, title, list);
    if (ex.phase === 'done') return resultsHTML(ex);
    return runnerHTML(ex);
  }

  function introHTML(kind, targetId, title, list) {
    const les = lesson(targetId) || {};
    const tried = les.last != null;
    const kinds = [...new Set(list.map((x) => x.type))];
    const backTabAct = kind === 'grammar' ? 'data-act="ln.gtab" data-t="lesson"' : 'data-act="ln.tab" data-t="grammar"';
    return `<div class="ln-pintro">
      <div class="ln-pintro-top">
        <span class="ln-pintro-ic">${I('target', 'lg')}</span>
        <div><p class="ln-hand">${kind === 'grammar' ? 'Latihan Jalur Kalimat' : 'Latihan grammar'}</p><h2>${esc(title || 'Latihan')}</h2></div>
      </div>
      <ul class="ln-pfacts">
        <li><b>${list.length}</b><span>butir</span></li>
        <li><b>${PASS}%</b><span>untuk lulus</span></li>
        <li><b>${tried ? `${les.best || 0}%` : '–'}</b><span>skor terbaik</span></li>
      </ul>
      <p class="ln-ptypes">${kinds.map((k) => `<span>${KIND[k]}</span>`).join('')}</p>
      ${les.done ? `<p class="ln-pdone">${I('check', 'sm')} Latihan ini sudah lulus. Mengulang tetap boleh, biar makin lancar.</p>` : ''}
      <button class="btn big" data-act="ln.exStart" data-kind="${kind}" data-id="${esc(targetId)}">${I('sparkle')} ${tried ? 'Latihan lagi' : 'Mulai latihan'}</button>
      ${les.read ? '' : `<button class="ln-link" ${backTabAct}>Belum baca materinya? Buka materi dulu</button>`}
    </div>`;
  }

  function runnerHTML(ex) {
    const x = ex.list[ex.i], n = ex.list.length, fb = ex.phase === 'fb';
    const qIn = once('q', `${ex.run}:${ex.i}`);
    const fbIn = fb && once('fb', `${ex.run}:${ex.i}`);
    let body;
    if (x.type === 'choice') body = choiceHTML(x, ex, fb);
    else if (x.type === 'fill') body = fillHTML(x, ex, fb);
    else if (x.type === 'order') body = orderHTML(x, ex, fb);
    else if (x.type === 'fix') body = fixHTML(x, ex, fb);
    else if (x.type === 'transform') body = transformHTML(x, ex, fb);
    else if (x.type === 'build') body = buildHTML(x, ex, fb);
    else body = writeHTML(x, ex);

    return `<div class="ln-run">
      <div class="ln-runtop">
        <button class="ln-x" data-act="ln.exQuit" aria-label="Keluar dari latihan">${I('x', 'sm')}</button>
        <div class="ln-bar ln-runbar"><i style="width:${pct(ex.i + (fb ? 1 : 0), n)}%"></i></div>
        <span class="ln-count">${ex.i + 1}<small>/${n}</small></span>
      </div>
      <div class="ln-qcard${qIn ? ' is-in' : ''}${fbIn ? ' is-judged' : ''}">
        <p class="ln-qtype">${ASK[x.type]}</p>
        ${body}
      </div>
      ${fb ? feedbackHTML(x, ex, fbIn) : ''}
    </div>`;
  }

  function choiceHTML(x, ex, fb) {
    const opts = arr(x.options), ans = +x.answer;
    const short = opts.every((o) => String(o).length <= 14);
    return `<p class="ln-q">${fb && BLANK.test(x.q || '') ? gapHTML(x.q, opts[ans], 'is-right') : gapHTML(x.q || '')}</p>
      <div class="ln-opts${short ? ' is-short' : ''}">${opts.map((o, i) => {
        const c = !fb ? '' : i === ans ? ' is-right' : i === ex.pick ? ' is-wrong' : ' is-dim';
        const tick = fb && i === ans ? I('check', 'sm') : fb && i === ex.pick ? I('x', 'sm') : '';
        return `<button class="ln-opt${c}" data-act="ln.pick" data-i="${i}"${fb ? ' disabled' : ''}><span class="ln-key">${String.fromCharCode(65 + i)}</span><span class="ln-optt">${esc(o)}</span>${tick}</button>`;
      }).join('')}</div>`;
  }

  function fillHTML(x, ex, fb) {
    const q = String(x.q || '');
    if (fb) return `<p class="ln-q">${BLANK.test(q) ? gapHTML(q, ex.given || '...', ex.ok ? 'is-right' : 'is-wrong') : esc(q)}</p>`;
    const parts = q.split(BLANK);
    const inline = parts.length === 2;
    const w = Math.min(14, Math.max(5, ...arr(x.answer).map((a) => String(a).length + 2)));
    const attrs = `name="ans" value="${esc(ex.val)}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" data-input="ln.type" aria-label="Jawaban"`;
    return `<form class="ln-fill" data-form="ln.check" autocomplete="off">
      <p class="ln-q">${inline ? `${esc(parts[0])}<input class="ln-blank" style="width:${w}ch" ${attrs}>${esc(parts[1])}` : gapHTML(q)}</p>
      ${inline ? '' : `<input class="ln-field" ${attrs}>`}
      <button class="btn ln-cek" type="submit">${I('check')} Cek jawaban</button>
    </form>`;
  }

  function orderHTML(x, ex, fb) {
    const words = arr(x.words), placed = ex.tiles;
    const strip = placed.length
      ? placed.map((wi, k) => `<button class="ln-tile is-on${ex.pop && k === placed.length - 1 ? ' is-pop' : ''}" data-act="ln.untile" data-i="${k}"${fb ? ' disabled' : ''}>${esc(words[wi])}</button>`).join('')
      : '<span class="ln-strip-hint">Ketuk kata di bawah satu per satu</span>';
    const bank = ex.bank.map((wi) => (placed.includes(wi)
      ? `<span class="ln-tile is-ghost" aria-hidden="true">${esc(words[wi])}</span>`
      : `<button class="ln-tile" data-act="ln.tile" data-i="${wi}">${esc(words[wi])}</button>`)).join('');
    return `${x.q ? `<p class="ln-q ln-q-sm">${md(x.q)}</p>` : ''}
      <div class="ln-strip${fb ? (ex.ok ? ' is-right' : ' is-wrong') : ''}">${strip}</div>
      ${fb ? '' : `<div class="ln-bank">${bank}</div>
      <div class="ln-row">
        <button class="btn ghost" data-act="ln.reset"${placed.length ? '' : ' disabled'}>${I('reset')} Ulang</button>
        <button class="btn" data-act="ln.check"${placed.length === words.length ? '' : ' disabled'}>${I('check')} Cek</button>
      </div>`}`;
  }

  function fixHTML(x, ex, fb) {
    if (fb) {
      return `<p class="ln-q ln-q-orig"><s>${esc(x.q)}</s></p>
      <p class="ln-given${ex.ok ? ' is-right' : ' is-wrong'}">${I(ex.ok ? 'check' : 'x', 'sm')}<span>${esc(ex.given || '(kosong)')}</span></p>`;
    }
    return `<p class="ln-q ln-q-orig">${esc(x.q)}</p>
      <form class="ln-fix" data-form="ln.check" autocomplete="off">
        <label class="ln-fixlbl" for="ln-ans">Ubah kalimat di bawah ini sampai benar:</label>
        <textarea id="ln-ans" name="ans" rows="2" data-input="ln.type" data-ln-enter autocapitalize="sentences" autocorrect="off" spellcheck="false" enterkeyhint="done">${esc(ex.val)}</textarea>
        <div class="ln-row">
          <button class="btn ghost" type="button" data-act="ln.restore">${I('reset')} Kembalikan</button>
          <button class="btn" type="submit">${I('check')} Cek</button>
        </div>
      </form>`;
  }

  function transformHTML(x, ex, fb) {
    const head = `<div class="ln-task-row"><span class="ln-task-badge">${esc(x.task)}</span></div>
      <div class="ln-src-sent"><p class="ln-q">${esc(x.q)}</p>${spk(x.q)}</div>`;
    if (fb) {
      return `${head}<p class="ln-given${ex.ok ? ' is-right' : ' is-wrong'}">${I(ex.ok ? 'check' : 'x', 'sm')}<span>${esc(ex.given || '(kosong)')}</span></p>`;
    }
    return `${head}<form class="ln-fix" data-form="ln.check" autocomplete="off">
      <label class="ln-fixlbl" for="ln-ans">Tulis kalimat hasil perubahannya:</label>
      <textarea id="ln-ans" name="ans" rows="2" data-input="ln.type" data-ln-enter autocapitalize="sentences" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="Ketik kalimat bahasa Inggrisnya...">${esc(ex.val)}</textarea>
      <button class="btn big" type="submit">${I('check')} Cek jawaban</button>
    </form>`;
  }

  function buildHTML(x, ex, fb) {
    const hints = arr(x.hint);
    const head = `<p class="ln-q">${esc(x.q)}</p>
      ${hints.length ? `<div class="ln-hints" aria-label="Petunjuk kata">
        ${hints.map((h) => (fb
          ? `<span class="ln-hintchip">${esc(h)}</span>`
          : `<button type="button" class="ln-hintchip" data-act="ln.hintWord" data-w="${esc(h)}">${esc(h)}</button>`)).join('')}
      </div>` : ''}`;
    if (fb) {
      return `${head}<p class="ln-given${ex.ok ? ' is-right' : ' is-wrong'}">${I(ex.ok ? 'check' : 'x', 'sm')}<span>${esc(ex.given || '(kosong)')}</span></p>`;
    }
    return `${head}<form class="ln-fix" data-form="ln.check" autocomplete="off">
      <label class="ln-fixlbl" for="ln-ans">Tulis kalimat lengkapnya (ketuk petunjuk kata untuk bantu isi):</label>
      <textarea id="ln-ans" name="ans" rows="2" data-input="ln.type" data-ln-enter autocapitalize="sentences" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="Ketik terjemahan bahasa Inggrisnya...">${esc(ex.val)}</textarea>
      <button class="btn big" type="submit">${I('check')} Cek jawaban</button>
    </form>`;
  }

  function writeHTML(x, ex) {
    const writes = ex.writes || [];
    const checklist = arr(x.checklist);
    const samples = arr(x.samples);
    const filled = writes.filter((w) => w.en.trim()).length;
    return `<div class="ln-write">
      <p class="ln-q">${esc(x.q)}</p>
      ${x.pattern ? `<p class="ln-wpat"><span>Pola:</span> <code>${esc(x.pattern)}</code></p>` : ''}
      <div class="ln-wlist">
        ${writes.map((w, idx) => `<div class="ln-witem">
          <div class="ln-whead"><b>Kalimat ${idx + 1}</b>${w.saved ? `<span class="ln-wsaved">${I('check', 'sm')} Tersimpan di setoran</span>` : ''}</div>
          <textarea rows="2" data-input="ln.wEn" data-idx="${idx}" data-focus-key="wEn_${idx}" autocapitalize="sentences" placeholder="Tulis kalimat bahasa Inggrisnya...">${esc(w.en)}</textarea>
          <div class="ln-warti-row">
            <input type="text" data-input="ln.wArti" data-idx="${idx}" data-focus-key="wArti_${idx}" value="${esc(w.arti)}" placeholder="Arti bahasa Indonesia (untuk disimpan ke setoran)">
            ${w.saved ? '' : `<button type="button" class="btn soft ln-wsave" data-act="ln.saveSent" data-idx="${idx}">${I('plus', 'sm')} Setoran</button>`}
          </div>
        </div>`).join('')}
      </div>
      ${checklist.length ? `<div class="ln-wcheck">
        <p class="ln-wcheck-h">${I('check', 'sm')} Cek sendiri kalimatmu:</p>
        ${checklist.map((c, ci) => `<label class="ln-wck">
          <input type="checkbox" data-change="ln.wTick" data-idx="${ci}" ${ex.checks?.[ci] ? 'checked' : ''}>
          <span>${md(c)}</span>
        </label>`).join('')}
      </div>` : ''}
      ${samples.length ? `<div class="ln-wsamp">
        <button type="button" class="btn ghost ln-wsamp-btn" data-act="ln.wSamples">${I('eye', 'sm')} ${ex.showSamples ? 'Sembunyikan contoh jawaban' : 'Lihat contoh jawaban'}</button>
        ${ex.showSamples ? `<ul class="ln-exlist">${samples.map((s) => `<li><div><p>${esc(s.en)}</p><small>${esc(s.arti)}</small></div>${spk(s.en)}</li>`).join('')}</ul>` : ''}
      </div>` : ''}
      <p class="ln-w-note">Latihan menulis tidak dinilai otomatis. Simpan kalimat favoritmu ke setoran supaya bisa dicek pacar lewat artinya.</p>
      <button type="button" class="btn big" data-act="ln.writeDone">${I('check')} Selesai${filled ? ` (${filled}/${writes.length} kalimat ditulis)` : ' & lihat hasil'}</button>
    </div>`;
  }

  function feedbackHTML(x, ex, anim) {
    const last = ex.i + 1 >= ex.list.length;
    const full = fullText(x);
    const alts = (x.type === 'fill' || x.type === 'fix' || x.type === 'transform' || x.type === 'build') ? arr(x.answer).slice(1) : [];
    return `<div class="ln-fb ${ex.ok ? 'is-right' : 'is-wrong'}${anim ? ' is-in' : ''}" role="status">
      <div class="ln-fb-head">
        <span class="ln-fb-ic">${I(ex.ok ? 'check' : 'x')}</span>
        <b>${ex.ok ? PRAISE[ex.i % PRAISE.length] : 'Belum tepat'}</b>
      </div>
      ${ex.ok ? '' : '<p class="ln-fb-lbl">Jawaban yang benar</p>'}
      ${full ? `<p class="ln-fb-ans"><span>${fullHTML(x)}</span>${spk(full)}</p>` : ''}
      ${alts.length && !ex.ok ? `<p class="ln-fb-alt">Juga diterima: ${alts.map(esc).join(' / ')}</p>` : ''}
      ${x.explain ? `<p class="ln-fb-exp">${md(x.explain)}</p>` : ''}
      <button class="btn big ln-next" data-act="ln.next">${last ? 'Lihat hasil' : 'Lanjut'} ${I('chevronRight')}</button>
    </div>`;
  }

  function resultsHTML(ex) {
    const n = ex.autoCount != null ? ex.autoCount : ex.list.length;
    const les = lesson(ex.targetId) || {};
    const pass = ex.score >= PASS;
    const mood = ex.score >= 80 ? 'love' : pass ? 'happy' : 'normal';
    const wrong = ex.list.map((x, i) => [x, ex.res[i]]).filter(([x, r]) => x.type !== 'write' && r && !r.ok);
    const anim = once('res', ex.run);
    const best = les.best != null ? les.best : ex.best;
    const stampLabel = ex.kind === 'grammar' ? 'LULUS' : 'UNIT LULUS';
    return `<div class="ln-res${anim ? ' is-in' : ''}">
      <div class="ln-res-card">
        ${pass && window.stampSVG ? `<span class="ln-res-stamp">${window.stampSVG('star', stampLabel)}</span>` : ''}
        <div class="ln-res-m bob">${App.mascot(mood)}</div>
        <p class="ln-hand">${ex.score === 100 ? 'Sempurna!' : pass ? 'Latihan lulus!' : 'Sedikit lagi!'}</p>
        <p class="ln-score"><b>${ex.score}%</b></p>
        <p class="ln-res-sub">${ex.right} dari ${n} benar · skor terbaik <b>${best}%</b></p>
        ${pass ? '' : `<p class="ln-res-need">Butuh ${PASS}% supaya mendapat centang di peta. Baca lagi kesalahannya, lalu coba sekali lagi.</p>`}
      </div>
      ${wrong.length ? `<section class="ln-res-list">
        <h3 class="ln-h3">${I('repeat', 'sm')} Yang perlu diulang (${wrong.length})</h3>
        <ul>${wrong.map(([x, r]) => `<li>
          <p class="ln-mq">${questionHTML(x)}</p>
          <p class="ln-bad">${I('x', 'sm')}<s>${esc(r.given || '(kosong)')}</s></p>
          <p class="ln-good">${I('check', 'sm')}<span>${esc(fullText(x))}</span>${spk(fullText(x))}</p>
        </li>`).join('')}</ul>
      </section>` : ''}
      <div class="ln-res-btns">
        <button class="btn soft" data-act="ln.exStart" data-kind="${ex.kind}" data-id="${esc(ex.targetId)}">${I('repeat')} Ulangi</button>
        <button class="btn" data-act="ln.back">${I('pin')} Kembali ke peta</button>
      </div>
    </div>`;
  }

  /* ---------- tes penempatan ---------- */
  function matchBand(bands, score) {
    let picked = bands[0];
    for (const b of bands) if (score >= b.min) picked = b;
    return picked;
  }

  function placementHTML() {
    const p = placementData();
    const qs = p.questions || [];
    if (!S.pl) S.pl = { i: 0, phase: 'q', pick: null, res: [], run: Date.now() };
    const pl = S.pl;
    if (pl.phase === 'done') return placementResultHTML(p, pl);
    const q = qs[pl.i];
    if (!q) return placementResultHTML(p, pl);
    const fb = pl.phase === 'fb';
    const opts = arr(q.options), ans = +q.answer;
    const short = opts.every((o) => String(o).length <= 14);
    const qIn = once('plq', `${pl.run}:${pl.i}`);
    const fbIn = fb && once('plfb', `${pl.run}:${pl.i}`);
    const last = pl.i + 1 >= qs.length;

    return `<div class="ln-root ln-unit ln-place${enterFx('placement')}">
      <div class="ln-topbar">
        <button class="ln-back" data-act="ln.placeQuit">${I('chevronRight', 'sm')}<span>Batal</span></button>
        <span class="ln-crumb">${esc(p.title || 'Tes penempatan')} · Level ${q.level} · Tahap ${esc(q.stage)}</span>
      </div>
      <div class="ln-run">
        <div class="ln-runtop">
          <div class="ln-bar ln-runbar"><i style="width:${pct(pl.i + (fb ? 1 : 0), qs.length)}%"></i></div>
          <span class="ln-count">${pl.i + 1}<small>/${qs.length}</small></span>
        </div>
        <div class="ln-qcard${qIn ? ' is-in' : ''}${fbIn ? ' is-judged' : ''}">
          <p class="ln-qtype">Pilih jawaban yang paling tepat</p>
          <p class="ln-q">${fb && BLANK.test(q.q || '') ? gapHTML(q.q, opts[ans], 'is-right') : gapHTML(q.q || '')}</p>
          <div class="ln-opts${short ? ' is-short' : ''}">${opts.map((o, i) => {
            const c = !fb ? '' : i === ans ? ' is-right' : i === pl.pick ? ' is-wrong' : ' is-dim';
            const tick = fb && i === ans ? I('check', 'sm') : fb && i === pl.pick ? I('x', 'sm') : '';
            return `<button class="ln-opt${c}" data-act="ln.plPick" data-i="${i}"${fb ? ' disabled' : ''}><span class="ln-key">${String.fromCharCode(65 + i)}</span><span class="ln-optt">${esc(o)}</span>${tick}</button>`;
          }).join('')}</div>
        </div>
        ${fb ? `<div class="ln-fb ${pl.ok ? 'is-right' : 'is-wrong'}${fbIn ? ' is-in' : ''}" role="status">
          <div class="ln-fb-head">
            <span class="ln-fb-ic">${I(pl.ok ? 'check' : 'x')}</span>
            <b>${pl.ok ? PRAISE[pl.i % PRAISE.length] : 'Belum tepat'}</b>
          </div>
          ${q.explain ? `<p class="ln-fb-exp">${md(q.explain)}</p>` : ''}
          <button class="btn big ln-next" data-act="ln.plNext">${last ? 'Lihat hasil penempatan' : 'Lanjut'} ${I('chevronRight')}</button>
        </div>` : ''}
      </div>
    </div>`;
  }

  function placementResultHTML(p, pl) {
    const qs = p.questions || [];
    const total = qs.length;
    const score = pl.res.filter(Boolean).length;
    const band = pl.band || matchBand(p.bands, score);
    const startU = getUnit(band.startUnit);
    const byLv = [1, 2, 3, 4, 5].map((lv) => {
      const idxs = qs.map((q, i) => (q.level === lv ? i : -1)).filter((i) => i >= 0);
      const ok = idxs.filter((i) => pl.res[i]).length;
      return { lv, ok, tot: idxs.length };
    });
    return `<div class="ln-root ln-unit ln-place${enterFx('pldone')}">
      <div class="ln-res is-in">
        <div class="ln-res-card">
          ${window.stampSVG ? `<span class="ln-res-stamp">${window.stampSVG('star', 'SIAP MULAI')}</span>` : ''}
          <div class="ln-res-m bob">${App.mascot('love')}</div>
          <p class="ln-hand">Hasil tes penempatan</p>
          <p class="ln-score"><b>${score}<small>/${total}</small></b></p>
          <p class="ln-res-sub"><b>${esc(band.label)}</b></p>
          <div class="ln-pl-rec">
            <div><small>Jalur Kalimat</small><b>Tahap ${esc(band.stage)}</b></div>
            <div><small>Unit Kosakata</small><b>${esc(band.startUnit)}${startU ? ` · ${esc(startU.title)}` : ''}</b></div>
          </div>
          <p class="ln-w-note">Tahap sebelumnya tidak dikunci dan tetap bisa kamu buka kapan saja kalau mau menengok lagi.</p>
        </div>
        <section class="ln-pl-break">
          <h3 class="ln-h3">${I('target', 'sm')} Rincian per level</h3>
          <ul class="ln-pfacts ln-pl-grid">
            ${byLv.map((x) => `<li><b>${x.ok}/${x.tot}</b><span>Level ${x.lv}</span></li>`).join('')}
          </ul>
        </section>
        <div class="ln-res-btns">
          <button class="btn" data-act="ln.plGo" data-track="grammar">${I('pencil')} Buka Jalur Kalimat</button>
          <button class="btn soft" data-act="ln.plGo" data-track="units">${I('book')} Lihat Unit Kosakata</button>
        </div>
      </div>
    </div>`;
  }

  /* ---------- event dari app.js ---------- */
  function act(op, el) {
    const d = (el && el.dataset) || {};
    const ex = S.ex;
    switch (op) {
      case 'track':
        S.track = d.track === 'units' ? 'units' : 'grammar';
        return App.render();
      case 'open': return openUnit(d.u, d.t);
      case 'gOpen': return openGrammar(d.g, d.t);
      case 'back': return toMap();
      case 'lvl': {
        const L = +d.level;
        S.open[L] = !isOpen(L, lvNum(currentUnitId()));
        return App.render();
      }
      case 'stage': {
        const st = d.stage;
        const curG = getGrammar(currentGrammarId());
        const curSt = curG ? curG.stage : (Store.settings().startStage || 'A');
        S.gOpen[st] = !isStageOpen(st, curSt);
        return App.render();
      }
      case 'tab': return setTab(d.t);
      case 'gtab': return setGTab(d.t);
      case 'start': {
        const u = getUnit(d.u);
        if (!u) return;
        App.startUnitNow(u.id);
        if (!document.getElementById('toast')?.classList.contains('show')) App.toast('Kartu baru harian sekarang diambil dari unit ini.');
        return App.render();
      }
      case 'study': {
        const u = getUnit(d.u);
        const ids = u ? knownIds(u) : [];
        if (!ids.length) return App.toast('Belum ada kartu dari unit ini yang dikenalkan.');
        return App.studyCards(ids);
      }
      case 'masterU': {
        if (!d.u) return;
        App.markUnitMastered(d.u);
        App.toast('Unit ditandai dikuasai. Kartunya dilewati dari setoran.');
        return App.render();
      }
      case 'unmasterU': {
        if (!d.u) return;
        App.unmarkUnitMastered(d.u);
        App.toast('Status dikuasai dibatalkan.');
        return App.render();
      }
      case 'masterLv': {
        const lv = +d.level;
        if (!lv) return;
        App.markLevelMastered(lv);
        App.toast(`Level ${lv} ditandai dikuasai. Kartunya dilewati dari setoran.`);
        return App.render();
      }
      case 'unmasterLv': {
        const lv = +d.level;
        if (!lv) return;
        App.unmarkLevelMastered(lv);
        App.toast(`Status dikuasai Level ${lv} dibatalkan.`);
        return App.render();
      }
      case 'exStart': {
        const kind = d.kind || (S.view === 'grammar' ? 'grammar' : 'unit');
        const id = d.id || (kind === 'grammar' ? S.gLesson : S.unit);
        return startRun(kind, id);
      }
      case 'exQuit':
        S.ex = null;
        return App.render();
      case 'next': return nextItem();
      case 'placeStart': return openPlacement();
      case 'placeQuit':
        S.pl = null;
        S.view = 'map';
        return App.render();
      case 'plPick': {
        const p = placementData();
        if (!p || !S.pl || S.pl.phase !== 'q') return;
        const q = p.questions[S.pl.i];
        if (!q) return;
        S.pl.pick = +d.i;
        S.pl.ok = S.pl.pick === +q.answer;
        S.pl.res[S.pl.i] = S.pl.ok;
        S.pl.phase = 'fb';
        App.render();
        later(() => document.querySelector('.ln-next')?.focus({ preventScroll: true }), 40);
        return;
      }
      case 'plNext': {
        const p = placementData();
        if (!p || !S.pl || S.pl.phase !== 'fb') return;
        if (S.pl.i + 1 >= p.questions.length) {
          const score = S.pl.res.filter(Boolean).length;
          const band = matchBand(p.bands, score);
          S.pl.band = band;
          S.pl.phase = 'done';
          App.setSettings({
            startUnit: band.startUnit,
            startStage: band.stage,
            placement: { score, total: p.questions.length, startUnit: band.startUnit, stage: band.stage, label: band.label, at: App.today() },
          });
          S.gOpen[band.stage] = true;
          S.open[lvNum(band.startUnit)] = true;
          App.render();
          App.confetti();
          App.toast(`Penempatan disimpan: mulai dari Tahap ${band.stage} & ${band.startUnit}.`);
          return;
        }
        S.pl.i++;
        S.pl.pick = null;
        S.pl.ok = null;
        S.pl.phase = 'q';
        return App.render();
      }
      case 'plGo':
        S.pl = null;
        return toMap(d.track || 'grammar');
    }
    if (!live()) return;
    const x = ex.list[ex.i];
    switch (op) {
      case 'pick':
        if (x.type !== 'choice') return;
        ex.pick = +d.i;
        return grade();
      case 'tile': {
        const wi = +d.i;
        if (x.type !== 'order' || ex.tiles.includes(wi)) return;
        ex.tiles.push(wi);
        ex.pop = true;
        return App.render();
      }
      case 'untile':
        ex.tiles.splice(+d.i, 1);
        ex.pop = false;
        return App.render();
      case 'reset':
        ex.tiles = [];
        ex.pop = false;
        return App.render();
      case 'check':
        if (x.type === 'order' && ex.tiles.length === arr(x.words).length) grade();
        return;
      case 'restore':
        ex.val = String(x.q || '');
        App.render();
        return focusAnswer();
      case 'hintWord': {
        const w = d.w || '';
        const cur = String(ex.val || '').trimEnd();
        ex.val = cur ? `${cur} ${w}` : w;
        App.render();
        return focusAnswer();
      }
      case 'wSamples':
        ex.showSamples = !ex.showSamples;
        return App.render();
      case 'saveSent': {
        const idx = +d.idx;
        const row = ex.writes && ex.writes[idx];
        if (!row) return;
        if (!row.en.trim()) return App.toast('Tulis kalimat bahasa Inggrisnya dulu.');
        if (!row.arti.trim()) return App.toast('Isi arti bahasa Indonesianya dulu supaya pacar bisa cek saat setoran.');
        const saved = App.saveCustomSentence({ en: row.en, arti: row.arti, lessonId: ex.targetId });
        if (saved) {
          row.saved = true;
          App.toast('Tersimpan ke kartu setoran!');
          App.render();
        }
        return;
      }
      case 'writeDone':
        return finishWrite();
    }
  }

  function form(op, f, fd) {
    if (op !== 'check' || !live()) return;
    const ex = S.ex;
    const el = f && f.querySelector('[name="ans"]');
    const v = String((fd && fd.get('ans')) ?? (el ? el.value : ''));
    ex.val = v;
    if (!v.trim()) return App.toast('Tulis jawabanmu dulu, ya.');
    grade();
  }

  function input(op, el) {
    if (!S.ex || S.ex.phase !== 'q') return;
    if (op === 'type') S.ex.val = el.value;
    else if (op === 'wEn') {
      const idx = +el.dataset.idx;
      if (S.ex.writes?.[idx]) { S.ex.writes[idx].en = el.value; S.ex.writes[idx].saved = false; }
    } else if (op === 'wArti') {
      const idx = +el.dataset.idx;
      if (S.ex.writes?.[idx]) { S.ex.writes[idx].arti = el.value; S.ex.writes[idx].saved = false; }
    }
  }

  function change(op, el) {
    if (op === 'wTick' && S.ex && S.ex.phase === 'q') {
      const idx = +el.dataset.idx;
      if (S.ex.checks) S.ex.checks[idx] = !!el.checked;
    }
  }

  /* ---------- listener modul ---------- */
  // Enter di kotak jawaban langsung mengecek (Shift+Enter tetap baris baru)
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
    const t = e.target;
    if (!t || !t.matches || !t.matches('textarea[data-ln-enter]')) return;
    e.preventDefault();
    const f = t.form;
    if (!f) return;
    if (f.requestSubmit) f.requestSubmit();
    else f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  // Ketuk tab "Belajar" saat sudah di halaman dalam: kembali ke peta
  document.addEventListener('click', (e) => {
    if (!e.target.closest || !e.target.closest('#tabs [data-tab="learn"]')) return;
    if (S.view !== 'map' && document.querySelector('#view .ln-root')) S.view = 'map';
  }, true);

  window.Learn = { view, act, form, input, change, openUnit, openGrammar, openPlacement, currentUnitId };
})();
