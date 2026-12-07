/* Lavendaily: galeri progres gambar.
   Dinding polaroid, linimasa, "Awal vs Sekarang", putar progres, lightbox.
   API: Gallery.section(), hydrate(root), act(op, el, ev), change(op, el), open(drawId). */
(() => {
  'use strict';

  const VIEW_KEY = 'lavendaily:galview';
  const SLIDE_MS = 1800;
  const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const BULAN_P = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  const HARI_P = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const TAPES = ['t-lav', 't-lav', 't-dots', 't-lav', 't-pink', 't-dots', 't-butter', 't-mint'];
  const TAPE_POS = ['', '', '', 'is-tl', 'is-tr'];
  // titik fokus ken-burns, bergantian per slide
  const KB = ['30% 35%', '70% 40%', '50% 70%', '35% 65%', '65% 30%'];

  /* ---------- helpers ---------- */
  const app = () => window.App || {};
  const I = (n, c = '') => (app().I ? app().I(n, c) : window.ic ? window.ic(n, c) : '');
  const esc = (s) => (app().esc ? app().esc(s) : String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`));
  const toast = (m) => app().toast && app().toast(m);
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const reduced = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

  const pad = (n) => String(n).padStart(2, '0');
  const ds = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
  const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ds(d); };
  const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
  const monday = (s) => addDays(s, -((parse(s).getDay() + 6) % 7));
  const today = () => { const t = app().today && app().today(); return isDate(t) ? t : ds(new Date()); };

  const dShort = (s) => { const d = parse(s); return `${d.getDate()} ${BULAN[d.getMonth()]}`; };
  const dMid = (s) => `${dShort(s)} ${parse(s).getFullYear()}`;
  const dDay = (s) => { const d = parse(s); return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`; };
  const dLong = (s) => { const d = parse(s); return `${HARI_P[d.getDay()]}, ${d.getDate()} ${BULAN_P[d.getMonth()]} ${d.getFullYear()}`; };
  const minsShort = (m) => { if (m < 60) return `${m}m`; const h = Math.floor(m / 60), r = m % 60; return r ? `${h}j ${r}m` : `${h}j`; };
  const minsLong = (m) => { if (m < 60) return `${m} menit`; const h = Math.floor(m / 60), r = m % 60; return r ? `${h} jam ${r} menit` : `${h} jam`; };
  const hours = (m) => String(Math.round((m / 60) * 10) / 10).replace('.', ',');

  /* ---------- glyph tambahan (gaya sama dengan icons.js) ---------- */
  const GLYPHS = {
    prev: '<path d="M14.4 5.6 8 12l6.4 6.4"/>',
    next: '<path d="M9.6 5.6 16 12l-6.4 6.4"/>',
    play: '<path d="M8.2 5.6c0-.8.9-1.3 1.6-.9l9.2 6c.6.4.6 1.4 0 1.8l-9.2 6c-.7.4-1.6-.1-1.6-.9z" fill="currentColor"/>',
    pause: '<rect x="6.8" y="5.6" width="3.4" height="12.8" rx="1.2" fill="currentColor"/><rect x="13.8" y="5.6" width="3.4" height="12.8" rx="1.2" fill="currentColor"/>',
    compare: '<path d="M12 3.4v17.2"/><path d="M9.6 5.8H6.2a2 2 0 0 0-2 2v8.4a2 2 0 0 0 2 2h3.4"/><path d="M14.4 5.8h3.4a2 2 0 0 1 2 2v8.4a2 2 0 0 1-2 2h-3.4"/><path d="M6.4 15.2l1.8-2.3 1.4 1.5"/><path d="M14.6 15.4l2.2-3.1 2.2 3.1"/>',
    grip: '<path d="M9.2 7.6 5 12l4.2 4.4"/><path d="M14.8 7.6 19 12l-4.2 4.4"/>',
  };
  const G = (n, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${GLYPHS[n]}</svg>`;

  // setangkai lavender: batang, dua daun, kuncup mengecil ke ujung
  function sprig(cls = '') {
    let buds = '';
    for (let k = 0; k < 7; k++) {
      const y = 45 - k * 5.4, r = 1 - k * 0.085, dx = 3.2 * r, rx = (2.5 * r).toFixed(2), ry = (3.9 * r).toFixed(2);
      const lx = (20 - dx).toFixed(1), rxp = (20 + dx).toFixed(1), y2 = (y - 2.3).toFixed(1);
      buds += `<ellipse class="b${k % 2 ? ' b2' : ''}" cx="${lx}" cy="${y.toFixed(1)}" rx="${rx}" ry="${ry}" transform="rotate(-24 ${lx} ${y.toFixed(1)})"/>`;
      buds += `<ellipse class="b${k % 2 ? '' : ' b2'}" cx="${rxp}" cy="${y2}" rx="${rx}" ry="${ry}" transform="rotate(24 ${rxp} ${y2})"/>`;
    }
    return `<svg class="gal-sprig ${cls}" viewBox="0 0 40 100" aria-hidden="true"><path class="s" d="M20 98c.5-16-.6-32 0-52"/><path class="l" d="M19.8 84c-6.4-1.2-10.4-6-11.2-12.6 6.2 1 10.6 5.4 11.2 12.6z"/><path class="l" d="M20.2 74c6-1.4 9.6-5.6 10.2-11.6-5.8 1.2-9.6 5.2-10.2 11.6z"/>${buds}<ellipse class="b" cx="20" cy="5.4" rx="1.9" ry="3.1"/></svg>`;
  }
  const BUD = '<svg class="gal-budsvg" viewBox="0 0 32 32" aria-hidden="true"><path class="s" d="M16 31V17"/><path class="l" d="M16 27c-3.6-.4-6-2.6-6.6-6 3.4.4 6 2.6 6.6 6z"/><ellipse class="b" cx="16" cy="6.4" rx="3" ry="4.4"/><ellipse class="b b2" cx="11.7" cy="10.8" rx="2.9" ry="4.2" transform="rotate(-32 11.7 10.8)"/><ellipse class="b b2" cx="20.3" cy="10.8" rx="2.9" ry="4.2" transform="rotate(32 20.3 10.8)"/><ellipse class="b" cx="12.7" cy="16.2" rx="2.6" ry="3.8" transform="rotate(-34 12.7 16.2)"/><ellipse class="b" cx="19.3" cy="16.2" rx="2.6" ry="3.8" transform="rotate(34 19.3 16.2)"/></svg>';

  /* ---------- data ---------- */
  function model() {
    let raw = [];
    try { raw = (window.Store && window.Store.all('draw')) || []; } catch (e) { raw = []; }
    const list = [];
    for (const r of raw) {
      if (!r || r.id == null || !isDate(r.date)) continue;
      list.push({
        id: String(r.id), date: r.date, t: +r._t || 0,
        minutes: Math.max(0, Math.round(+r.minutes || 0)),
        note: typeof r.note === 'string' ? r.note.trim() : '',
        photo: r.photo ? String(r.photo) : null,
      });
    }
    // terbaru dulu: tanggal, lalu _t
    list.sort((a, b) => (a.date === b.date ? b.t - a.t : a.date < b.date ? 1 : -1));
    const first = list.length ? list[list.length - 1].date : null;
    for (const x of list) x.day = diffDays(first, x.date) + 1;
    return { list, first, last: list.length ? list[0].date : null, photos: list.filter((x) => x.photo).reverse() };
  }

  function weekly(list) {
    const cur = monday(today());
    const weeks = [];
    for (let k = 7; k >= 0; k--) weeks.push({ week: addDays(cur, -7 * k), minutes: 0 });
    const at = Object.fromEntries(weeks.map((w) => [w.week, w]));
    for (const x of list) { const w = at[monday(x.date)]; if (w) w.minutes += x.minutes; }
    return weeks;
  }

  const getView = () => { try { return localStorage.getItem(VIEW_KEY) === 'line' ? 'line' : 'wall'; } catch (e) { return 'wall'; } };

  /* ---------- section ---------- */
  let seen = null; // id yang tampil di render sebelumnya, untuk animasi "baru"

  function section() {
    const m = model();
    const fresh = !document.querySelector('.gal-root:not(.gal-empty)');
    const prev = seen;
    seen = new Set(m.list.map((x) => x.id));
    if (!m.list.length) return emptyHTML();
    const fresh2 = fresh || !prev;
    const added = fresh2 ? null : new Set(m.list.filter((x) => !prev.has(x.id)).map((x) => x.id));
    const view = getView();
    return `<section class="gal-root${fresh2 ? ' gal-enter' : ''}" data-view="${view}">
      ${stripHTML(m)}
      ${ctaHTML(m)}
      <div class="gal-bar">
        <h2 class="gal-h">${I('image')} Galeri progres</h2>
        <div class="gal-seg" role="tablist" aria-label="Tampilan galeri" data-v="${view}">
          <button type="button" role="tab" aria-selected="${view === 'wall'}" data-act="gal.view" data-v="wall">${I('pin', 'sm')}<span>Dinding</span></button>
          <button type="button" role="tab" aria-selected="${view === 'line'}" data-act="gal.view" data-v="line">${I('sprout', 'sm')}<span>Linimasa</span></button>
        </div>
      </div>
      <div class="gal-body">${view === 'line' ? lineHTML(m) : wallHTML(m, added)}</div>
    </section>`;
  }

  function stripHTML(m) {
    const minutes = m.list.reduce((a, x) => a + x.minutes, 0);
    const days = new Set(m.list.map((x) => x.date)).size;
    const weeks = weekly(m.list);
    const max = Math.max(1, ...weeks.map((w) => w.minutes));
    const now = weeks[weeks.length - 1];
    const bars = weeks.map((w, k) => {
      const last = k === weeks.length - 1;
      const label = last ? 'Minggu ini' : `Minggu ${dShort(w.week)}`;
      return `<i class="${last ? 'is-now' : ''}${w.minutes ? '' : ' is-zero'}" style="--h:${Math.round((w.minutes / max) * 100)}%;--k:${k}" tabindex="0" role="img" aria-label="${label}: ${minsLong(w.minutes)}" data-tip="${last ? 'minggu ini' : dShort(w.week)} · ${minsShort(w.minutes)}"></i>`;
    }).join('');
    return `<div class="gal-strip">
      ${sprig('gal-strip-sprig')}
      <div class="gal-stats">
        <div class="gal-stat"><b>${m.list.length}</b><small>gambar</small></div>
        <div class="gal-stat"><b>${hours(minutes)}</b><small>jam total</small></div>
        <div class="gal-stat"><b>${days}</b><small>hari menggambar</small></div>
      </div>
      <div class="gal-strip-foot">
        <dl class="gal-range">
          <div><dt>pertama</dt><dd>${dMid(m.first)}</dd></div>
          <div><dt>terbaru</dt><dd>${dMid(m.last)}</dd></div>
        </dl>
        <div class="gal-spark">
          <div class="gal-spark-bars" role="group" aria-label="Menit menggambar per minggu, 8 minggu terakhir">${bars}</div>
          <small>menit per minggu · <b>${minsShort(now.minutes)}</b> minggu ini</small>
        </div>
      </div>
    </div>`;
  }

  function ctaHTML(m) {
    const ok = m.photos.length >= 2;
    const need = '<small>butuh 2 foto dulu</small>';
    return `<div class="gal-cta">
      <button type="button" class="gal-cta-btn" data-act="gal.compare"${ok ? '' : ' disabled'}>
        <span class="gal-cta-ic">${G('compare')}</span>
        <span class="gal-cta-tx"><b>Awal vs Sekarang</b>${ok ? '<small>geser &amp; bandingkan</small>' : need}</span>
      </button>
      <button type="button" class="gal-cta-btn is-play" data-act="gal.play"${ok ? '' : ' disabled'}>
        <span class="gal-cta-ic">${G('play')}</span>
        <span class="gal-cta-tx"><b>Putar progres</b>${ok ? `<small>${m.photos.length} foto, dari awal</small>` : need}</span>
      </button>
    </div>`;
  }

  // isi bingkai foto: <img> lazy, atau tile lucu kalau tanpa foto
  function pic(x, lazy = true) {
    if (!x.photo) return `<span class="gal-pic is-empty"><span class="gal-pic-ic">${I('brush', 'lg')}</span><em>${x.minutes ? minsLong(x.minutes) : 'tanpa foto'}</em></span>`;
    return `<span class="gal-pic"><img class="gal-img" data-thumb="${esc(x.photo)}"${lazy ? ' data-lazy' : ''} alt="" decoding="async" draggable="false"></span>`;
  }

  function groupByMonth(list) {
    const out = [];
    for (const x of list) {
      const k = x.date.slice(0, 7);
      if (!out.length || out[out.length - 1].key !== k) out.push({ key: k, items: [] });
      out[out.length - 1].items.push(x);
    }
    return out;
  }

  function wallHTML(m, added) {
    const t = today();
    let k = 0;
    return `<div class="gal-wall">${groupByMonth(m.list).map((g) => {
      const [y, mo] = g.key.split('-').map(Number);
      const mins = g.items.reduce((a, x) => a + x.minutes, 0);
      return `<section class="gal-month">
        <header class="gal-month-h"><h3><span>${BULAN_P[mo - 1]}</span> <small>${y}</small></h3><span>${g.items.length} gambar · ${hours(mins)} jam</span></header>
        <div class="gal-grid">${g.items.map((x) => polaroid(x, k++, added, t)).join('')}</div>
      </section>`;
    }).join('')}</div>`;
  }

  function polaroid(x, k, added, t) {
    const h = hash(x.id);
    const rot = (((h % 1000) / 1000) - 0.5) * 5.4;
    const tape = TAPES[(h >>> 10) % TAPES.length];
    const pos = TAPE_POS[(h >>> 14) % TAPE_POS.length];
    const tr = ((((h >>> 18) % 100) / 100) - 0.5) * 9;
    const cls = ['gal-pol'];
    if (k < 24) cls.push('is-st');
    if (added && added.has(x.id)) cls.push('gal-new');
    const label = `Lihat gambar ${dShort(x.date)}${x.minutes ? ', ' + minsLong(x.minutes) : ''}`;
    return `<button type="button" class="${cls.join(' ')}" data-act="gal.open" data-id="${esc(x.id)}" style="--r:${rot.toFixed(2)}deg;--tr:${tr.toFixed(1)}deg;--i:${Math.min(k, 24)}" aria-label="${esc(label)}">
      <span class="gal-tape ${tape} ${pos}" aria-hidden="true"></span>
      ${x.date === t ? '<span class="gal-sticker" aria-hidden="true">baru!</span>' : ''}
      ${pic(x)}
      <span class="gal-cap">${dShort(x.date)}${x.minutes ? ` · ${minsShort(x.minutes)}` : ''}</span>
    </button>`;
  }

  function lineHTML(m) {
    let month = '';
    let k = 0;
    const items = m.list.map((x) => {
      let head = '';
      const mk = x.date.slice(0, 7);
      if (mk !== month) {
        month = mk;
        const [y, mo] = mk.split('-').map(Number);
        head = `<li class="gal-line-m" aria-hidden="true"><span>${BULAN_P[mo - 1]} ${y}</span></li>`;
      }
      const side = k % 2 ? 'is-r' : 'is-l';
      const row = `<li class="gal-li ${side}${k < 12 ? ' is-st' : ''}" style="--i:${Math.min(k, 12)};--r:${k % 2 ? 2 : -2}deg">
        <span class="gal-bud" aria-hidden="true">${BUD}</span>
        <button type="button" class="gal-li-card" data-act="gal.open" data-id="${esc(x.id)}" aria-label="${esc(`Lihat gambar ${dLong(x.date)}`)}">
          <span class="gal-li-thumb">${pic(x)}</span>
          <span class="gal-li-body">
            <b class="gal-li-date">${dDay(x.date)}</b>
            <span class="gal-li-meta"><span class="gal-day">Hari ke-${x.day}</span>${x.minutes ? `<span class="gal-min">${I('clock', 'sm')} ${minsLong(x.minutes)}</span>` : ''}</span>
            ${x.note ? `<span class="gal-li-note">${esc(x.note)}</span>` : ''}
          </span>
        </button>
      </li>`;
      k++;
      return head + row;
    }).join('');
    return `<ol class="gal-line">
      <li class="gal-line-top" aria-hidden="true">${sprig()}</li>
      ${items}
      <li class="gal-line-end"><span class="gal-line-seed">${I('sprout')}</span><span><b>Awal perjalanan</b><small>Hari ke-1 · ${dLong(m.first)}</small></span></li>
    </ol>`;
  }

  function emptyHTML() {
    let deco = '';
    try { deco = window.Deco && typeof window.Deco.sprig === 'function' ? String(window.Deco.sprig() || '') : ''; } catch (e) { deco = ''; }
    const sp = deco || sprig();
    return `<section class="gal-root gal-empty">
      <div class="gal-empty-art">
        <span class="gal-empty-sp is-l">${sp}</span>
        <div class="gal-empty-mascot">${app().mascot ? app().mascot('happy') : ''}</div>
        <span class="gal-empty-sp is-r">${sp}</span>
      </div>
      <h3>Dinding galerimu masih kosong</h3>
      <p>Setor gambar pertamamu hari ini, sekecil apa pun. Pelan-pelan, di sini akan kelihatan sejauh apa kamu berkembang.</p>
      <div class="gal-empty-frames" aria-hidden="true">
        <span class="gal-ghost"><i></i><em>Hari ke-1</em></span>
        <span class="gal-ghost"><i></i><em>Hari ke-2</em></span>
        <span class="gal-ghost"><i></i><em>Hari ke-3</em></span>
      </div>
    </section>`;
  }

  /* ---------- foto: cache kecil + lazy load ---------- */
  const cache = { thumb: new Map(), full: new Map() };
  const LIMIT = { thumb: 400, full: 10 };
  const inflight = new Map();

  function peek(id, size) {
    const m = cache[size];
    if (!id || !m.has(id)) return null;
    const v = m.get(id); m.delete(id); m.set(id, v); // LRU
    return v;
  }
  function keep(id, size, url) {
    const m = cache[size];
    m.delete(id); m.set(id, url);
    while (m.size > LIMIT[size]) m.delete(m.keys().next().value);
  }
  function forget(id) { cache.thumb.delete(id); cache.full.delete(id); }
  function getPhoto(id, size) {
    if (!id) return Promise.resolve(null);
    const hit = peek(id, size);
    if (hit) return Promise.resolve(hit);
    const k = size + '|' + id;
    if (inflight.has(k)) return inflight.get(k);
    const p = Promise.resolve()
      .then(() => window.Store.photos.get(id, size))
      .then((url) => { if (url) keep(id, size, url); return url || null; }, () => null)
      .finally(() => inflight.delete(k));
    inflight.set(k, p);
    return p;
  }

  let io = null;
  const watched = new Set();
  function observer() {
    if (io || !('IntersectionObserver' in window)) return io;
    io = new IntersectionObserver((ents) => {
      for (const e of ents) {
        if (!e.isIntersecting) continue;
        io.unobserve(e.target); watched.delete(e.target);
        load(e.target);
      }
    }, { rootMargin: '500px 0px' });
    return io;
  }

  function hydrate(root) {
    const scope = root && root.querySelectorAll ? root : document;
    for (const el of watched) if (!el.isConnected) { if (io) io.unobserve(el); watched.delete(el); }
    scope.querySelectorAll('img[data-thumb], img[data-full]').forEach((img) => {
      if (img.__gal) return;
      img.__gal = true;
      const t = img.dataset.thumb, f = img.dataset.full;
      const hit = peek(f, 'full') || peek(t, 'thumb');
      if (hit) {
        setSrc(img, hit, true);
        if (f && !peek(f, 'full')) upgrade(img);
        return;
      }
      const obs = img.hasAttribute('data-lazy') ? observer() : null;
      if (obs) { watched.add(img); obs.observe(img); } else load(img);
    });
  }

  function load(img) {
    const t = img.dataset.thumb, f = img.dataset.full;
    if (!t) { getPhoto(f, 'full').then((url) => (url ? setSrc(img, url, false) : missing(img))); return; }
    getPhoto(t, 'thumb').then((url) => {
      if (url) setSrc(img, url, false);
      if (f) upgrade(img, !url);
      else if (!url) missing(img);
    });
  }

  // thumb dulu, lalu ganti ke versi penuh setelah siap
  function upgrade(img, onlyHope) {
    getPhoto(img.dataset.full, 'full').then((url) => {
      if (!url) { if (onlyHope) missing(img); return; }
      if (!img.isConnected) return;
      if (!img.src) return setSrc(img, url, false);
      const pre = new Image();
      pre.src = url;
      (pre.decode ? pre.decode() : Promise.resolve()).catch(() => {}).then(() => {
        if (img.isConnected) { img.src = url; img.classList.add('is-full'); }
      });
    });
  }

  function setSrc(img, url, instant) {
    if (instant) img.classList.add('is-instant');
    const done = () => {
      if (img.naturalWidth) img.style.setProperty('--ar', (img.naturalWidth / img.naturalHeight).toFixed(4));
      img.classList.add('is-ready');
      const box = img.parentElement;
      if (box) box.classList.add('is-ready');
      img.dispatchEvent(new Event('gal:ready', { bubbles: true }));
    };
    const fail = () => {
      if (img.getAttribute('src') !== url) return; // src sudah diganti versi penuh
      if (img.complete && img.naturalWidth) done(); else missing(img);
    };
    img.src = url;
    if (img.decode) img.decode().then(done, fail);
    else if (img.complete) done();
    else { img.addEventListener('load', done, { once: true }); img.addEventListener('error', fail, { once: true }); }
  }

  function missing(img) {
    const box = img.parentElement;
    if (!box || box.classList.contains('is-missing')) return;
    box.classList.add('is-missing', 'is-ready');
    box.insertAdjacentHTML('beforeend', `<span class="gal-miss">${I('image')}<em>foto belum ada</em></span>`);
  }

  /* ---------- overlay (lightbox / bandingkan / putar) ---------- */
  let live = null;

  function alive(s) {
    if (!s || s.dead) return false;
    const ov = s.root.closest('#overlay');
    return s.root.isConnected && !(ov && ov.hidden) && s.root.getClientRects().length > 0;
  }
  function cur(kind) {
    if (live && !alive(live)) teardown(live);
    return live && live.kind === kind ? live : null;
  }

  function mount(kind, html) {
    if (live) teardown(live);
    const opener = document.activeElement;
    let sheet = app().openSheet ? app().openSheet(html, 'full') : null;
    if (!(sheet instanceof Element)) sheet = document.querySelector('#overlay .sheet');
    const root = sheet && sheet.querySelector('.gal-ov');
    if (!root) return null;
    // sheet "full" yang lebih sempit dari layar: matikan animasi naiknya supaya overlay fixed tidak terpotong
    if (sheet.getBoundingClientRect().width < window.innerWidth - 2) sheet.style.animation = 'none';
    const s = { kind, root, opener, dead: false, ac: new AbortController(), ref: {}, timer: 0, raf: 0 };
    root.querySelectorAll('[data-ref]').forEach((el) => { s.ref[el.dataset.ref] = el; });
    // tutup dari mana pun (tombol, backdrop, Esc milik app): bersihkan listener
    const host = root.closest('#overlay') || sheet.parentNode || document.body;
    s.mo = new MutationObserver(() => { if (!alive(s)) teardown(s); });
    s.mo.observe(host, { childList: true, attributes: true, attributeFilter: ['hidden', 'class'] });
    document.addEventListener('keydown', (e) => onKey(s, e), { signal: s.ac.signal });
    live = s;
    try { root.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    return s;
  }

  function teardown(s) {
    if (!s || s.dead) return;
    s.dead = true;
    clearTimeout(s.timer);
    cancelAnimationFrame(s.raf);
    s.ac.abort();
    if (s.mo) s.mo.disconnect();
    if (live === s) live = null;
    const o = s.opener;
    if (o && o.isConnected && o.focus && document.activeElement !== o) { try { o.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  }

  const close = () => { if (app().closeSheet) app().closeSheet(); if (live) teardown(live); };

  function onKey(s, e) {
    if (!alive(s)) return teardown(s);
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const tag = (e.target && e.target.tagName) || '';
    const field = /^(SELECT|INPUT|TEXTAREA)$/.test(tag);
    const btn = tag === 'BUTTON';
    const k = e.key;
    if (k === 'Escape') { e.preventDefault(); close(); return; }
    if (field) return;
    if (s.kind === 'lb') {
      if (k === 'ArrowLeft') { e.preventDefault(); lbStep(s, -1); }
      else if (k === 'ArrowRight') { e.preventDefault(); lbStep(s, 1); }
    } else if (s.kind === 'ss') {
      if (k === 'ArrowLeft') { e.preventDefault(); ssStep(s, -1); }
      else if (k === 'ArrowRight') { e.preventDefault(); ssStep(s, 1); }
      else if (k === 'Home') { e.preventDefault(); ssShow(s, 0, -1); }
      else if (k === 'End') { e.preventDefault(); ssShow(s, s.list.length - 1, 1); }
      else if ((k === ' ' || k === 'Spacebar') && !btn) { e.preventDefault(); ssToggle(s); }
    } else if (s.kind === 'cmp') {
      const step = e.shiftKey ? 10 : 2;
      const d = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step, PageDown: -10, PageUp: 10 }[k];
      if (d) { e.preventDefault(); cmpStop(s); cmpPos(s, s.pos + d); }
      else if (k === 'Home') { e.preventDefault(); cmpStop(s); cmpPos(s, 0); }
      else if (k === 'End') { e.preventDefault(); cmpStop(s); cmpPos(s, 100); }
    }
  }

  // geser kiri/kanan dengan jari atau mouse
  function swipe(el, s, onNext, onPrev) {
    let x0 = null, y0 = 0, id = null;
    const sig = { signal: s.ac.signal };
    el.addEventListener('pointerdown', (e) => {
      if (e.button > 0 || e.target.closest('button, select, a')) return;
      x0 = e.clientX; y0 = e.clientY; id = e.pointerId;
    }, sig);
    el.addEventListener('pointerup', (e) => {
      if (x0 === null || e.pointerId !== id) return;
      const dx = e.clientX - x0, dy = e.clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.3) (dx < 0 ? onNext : onPrev)();
    }, sig);
    el.addEventListener('pointercancel', () => { x0 = null; }, sig);
  }

  /* ---------- lightbox ---------- */
  function open(drawId) {
    const m = model();
    if (!m.list.length) return;
    let i = m.list.findIndex((x) => x.id === String(drawId));
    if (i < 0) i = 0;
    const html = `<div class="gal-ov gal-lb" role="dialog" aria-modal="true" aria-label="Lihat gambar" tabindex="-1">
      <header class="gal-top">
        <button type="button" class="gal-ib" data-act="gal.lbDel" aria-label="Hapus gambar ini">${I('trash')}</button>
        <span class="gal-count" data-ref="count"></span>
        <button type="button" class="gal-ib" data-act="gal.close" aria-label="Tutup">${I('x')}</button>
      </header>
      <div class="gal-lb-stage" data-ref="stage">
        <figure class="gal-lb-fig" data-ref="fig"></figure>
        <button type="button" class="gal-nav is-prev" data-act="gal.lbPrev" data-ref="prev" aria-label="Gambar sebelumnya">${G('prev')}</button>
        <button type="button" class="gal-nav is-next" data-act="gal.lbNext" data-ref="next" aria-label="Gambar berikutnya">${G('next')}</button>
      </div>
      <div class="gal-lb-info" data-ref="info"></div>
      <div class="gal-confirm" data-ref="confirm" role="alertdialog" aria-label="Konfirmasi hapus" hidden>
        <p><b>Hapus gambar ini?</b><span>Foto dan catatannya ikut terhapus dari semua perangkat.</span></p>
        <div class="gal-confirm-row">
          <button type="button" class="btn soft" data-act="gal.lbDelNo">Batal</button>
          <button type="button" class="btn danger" data-act="gal.lbDelYes">${I('trash')} Ya, hapus</button>
        </div>
      </div>
    </div>`;
    const s = mount('lb', html);
    if (!s) return;
    s.list = m.list;
    s.i = i;
    swipe(s.ref.stage, s, () => lbStep(s, 1), () => lbStep(s, -1));
    lbShow(s, 0);
  }

  function lbShow(s, dir) {
    const x = s.list[s.i];
    const n = s.list.length;
    const fig = s.ref.fig;
    const h = hash(x.id);
    fig.style.setProperty('--r', `${((((h % 1000) / 1000) - 0.5) * 2.4).toFixed(2)}deg`);
    fig.classList.toggle('is-empty', !x.photo);
    fig.innerHTML = x.photo
      ? `<span class="gal-tape ${TAPES[(h >>> 10) % TAPES.length]}" aria-hidden="true"></span><img class="gal-lb-img" data-thumb="${esc(x.photo)}" data-full="${esc(x.photo)}" alt="${esc(`Gambar ${dLong(x.date)}`)}" draggable="false">`
      : `<span class="gal-lb-none"><span class="gal-pic-ic">${I('brush', 'xl')}</span><b>${x.minutes ? minsLong(x.minutes) : 'Latihan'}</b><small>tanpa foto</small></span>`;
    fig.classList.remove('is-in', 'is-in-l', 'is-in-r');
    void fig.offsetWidth;
    fig.classList.add(dir > 0 ? 'is-in-r' : dir < 0 ? 'is-in-l' : 'is-in');
    hydrate(fig);
    const badge = x.day === 1 ? '<span class="gal-badge is-first">gambar pertama</span>' : s.i === 0 ? '<span class="gal-badge">terbaru</span>' : '';
    s.ref.info.innerHTML = `<div class="gal-lb-when"><span class="gal-day">Hari ke-${x.day}</span>${badge}</div>
      <b class="gal-lb-date">${dLong(x.date)}</b>
      ${x.minutes ? `<span class="gal-lb-min">${I('clock', 'sm')} ${minsLong(x.minutes)} menggambar</span>` : ''}
      ${x.note ? `<p class="gal-lb-note">${esc(x.note)}</p>` : ''}`;
    s.ref.count.textContent = `${s.i + 1} / ${n}`;
    s.ref.prev.disabled = s.i <= 0;
    s.ref.next.disabled = s.i >= n - 1;
    s.ref.confirm.hidden = true;
    // siapkan tetangga supaya geser terasa instan
    for (const j of [s.i + 1, s.i - 1]) { const y = s.list[j]; if (y && y.photo) getPhoto(y.photo, 'thumb'); }
    const nx = s.list[s.i + (dir < 0 ? -1 : 1)];
    if (nx && nx.photo) getPhoto(nx.photo, 'full');
  }

  function lbStep(s, d) {
    if (!s) return;
    const j = s.i + d;
    if (j < 0 || j >= s.list.length) {
      s.ref.fig.classList.remove('is-bump');
      void s.ref.fig.offsetWidth;
      s.ref.fig.classList.add('is-bump');
      return;
    }
    s.i = j;
    lbShow(s, d);
  }

  function lbDelete(s) {
    const x = s.list[s.i];
    try { window.Store.del('draw', x.id); } catch (e) { toast('Gagal menghapus. Coba lagi.'); return; }
    if (x.photo) {
      forget(x.photo);
      try { Promise.resolve(window.Store.photos.del(x.photo)).catch(() => {}); } catch (e) { /* foto tetap terhapus saat sinkron */ }
    }
    if (seen) seen.delete(x.id);
    app().closeSheet();
    teardown(s);
    app().render();
    toast('Gambar dihapus.');
  }

  /* ---------- Awal vs Sekarang ---------- */
  function compare() {
    const m = model();
    const ph = m.photos;
    if (ph.length < 2) { toast('Butuh minimal 2 foto untuk dibandingkan.'); return; }
    const a = ph[0], b = ph[ph.length - 1];
    const opts = (sel) => ph.map((x) => `<option value="${esc(x.id)}"${x.id === sel.id ? ' selected' : ''}>Hari ke-${x.day} · ${dMid(x.date)}</option>`).join('');
    const html = `<div class="gal-ov gal-cmp" role="dialog" aria-modal="true" aria-label="Awal vs Sekarang" tabindex="-1">
      <header class="gal-top">
        <span class="gal-title"><b>Awal vs Sekarang</b><small>geser garisnya pelan-pelan</small></span>
        <button type="button" class="gal-ib" data-act="gal.close" aria-label="Tutup">${I('x')}</button>
      </header>
      <div class="gal-pick">
        <label><span>Awal</span><select data-change="gal.cmpA" data-ref="selA">${opts(a)}</select></label>
        <button type="button" class="gal-ib is-sm" data-act="gal.cmpSwap" aria-label="Tukar kiri dan kanan">${I('repeat', 'sm')}</button>
        <label><span>Sekarang</span><select data-change="gal.cmpB" data-ref="selB">${opts(b)}</select></label>
      </div>
      <div class="gal-cmp-stage">
        <div class="gal-cmp-frame" data-ref="frame" style="--pos:50%">
          <div class="gal-cmp-layer is-a" data-ref="la"></div>
          <div class="gal-cmp-layer is-b" data-ref="lb"></div>
          <span class="gal-cmp-tag is-a" data-ref="ta"></span>
          <span class="gal-cmp-tag is-b" data-ref="tb"></span>
          <div class="gal-cmp-handle" data-ref="handle" role="slider" tabindex="0" aria-label="Geser untuk membandingkan" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50">
            <span class="gal-cmp-knob">${G('grip')}</span>
          </div>
        </div>
      </div>
      <p class="gal-cmp-foot" data-ref="foot"></p>
    </div>`;
    const s = mount('cmp', html);
    if (!s) return;
    s.list = ph; s.a = a; s.b = b; s.pos = 50;
    cmpLayer(s, 'a'); cmpLayer(s, 'b'); cmpFoot(s);
    const f = s.ref.frame;
    let drag = false;
    const sig = { signal: s.ac.signal };
    const move = (e) => { const r = f.getBoundingClientRect(); cmpPos(s, ((e.clientX - r.left) / r.width) * 100); };
    f.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      e.preventDefault();
      cmpStop(s);
      drag = true;
      f.classList.add('is-drag');
      try { f.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      move(e);
    }, sig);
    f.addEventListener('pointermove', (e) => { if (drag) move(e); }, sig);
    const end = () => { drag = false; f.classList.remove('is-drag'); };
    f.addEventListener('pointerup', end, sig);
    f.addEventListener('pointercancel', end, sig);
    f.addEventListener('lostpointercapture', end, sig);
    // sapuan kecil sebagai petunjuk bahwa garisnya bisa digeser
    if (!reduced()) {
      const t0 = performance.now() + 450;
      const tick = (now) => {
        if (s.dead) return;
        const t = (now - t0) / 1300;
        if (t >= 1) { cmpPos(s, 50); return; }
        if (t > 0) cmpPos(s, 50 - Math.sin(t * Math.PI * 2) * 16 * (1 - t * 0.35));
        s.raf = requestAnimationFrame(tick);
      };
      s.raf = requestAnimationFrame(tick);
    }
  }

  function cmpStop(s) { cancelAnimationFrame(s.raf); s.raf = 0; }
  function cmpPos(s, p) {
    s.pos = clamp(p, 0, 100);
    s.ref.frame.style.setProperty('--pos', `${s.pos.toFixed(2)}%`);
    const h = s.ref.handle;
    h.setAttribute('aria-valuenow', String(Math.round(s.pos)));
    h.setAttribute('aria-valuetext', `${Math.round(s.pos)}% Awal terlihat`);
  }
  function cmpLayer(s, side) {
    const x = s[side];
    const box = s.ref[side === 'a' ? 'la' : 'lb'];
    box.innerHTML = `<img class="gal-cmp-img" data-thumb="${esc(x.photo)}" data-full="${esc(x.photo)}" alt="${esc(`${side === 'a' ? 'Awal' : 'Sekarang'}: Hari ke-${x.day}`)}" draggable="false">`;
    const img = box.firstChild;
    if (side === 'b') {
      img.addEventListener('gal:ready', () => {
        if (img.naturalWidth) s.ref.frame.style.setProperty('--ar', (img.naturalWidth / img.naturalHeight).toFixed(4));
      }, { signal: s.ac.signal });
    }
    hydrate(box);
    s.ref[side === 'a' ? 'ta' : 'tb'].innerHTML = `<b>Hari ke-${x.day}</b><small>${dMid(x.date)}</small>`;
  }
  function cmpFoot(s) {
    const [p, q] = s.a.date <= s.b.date ? [s.a, s.b] : [s.b, s.a];
    const gap = diffDays(p.date, q.date);
    const between = model().list.filter((x) => x.date >= p.date && x.date <= q.date).length;
    s.ref.foot.innerHTML = gap
      ? `${I('sparkle', 'sm')} Jarak <b>${gap} hari</b> dan <b>${between} gambar</b> di antaranya.`
      : `${I('sparkle', 'sm')} Dua gambar di hari yang sama.`;
  }
  function cmpPick(s, side, id) {
    const x = s.list.find((y) => y.id === id);
    if (!x) return;
    s[side] = x;
    cmpLayer(s, side);
    cmpFoot(s);
  }

  /* ---------- Putar progres ---------- */
  function play() {
    const m = model();
    const list = m.photos;
    if (list.length < 2) { toast('Butuh minimal 2 foto untuk diputar.'); return; }
    const many = list.length > 30;
    const dots = many
      ? '<span class="gal-ss-track"><i data-ref="fill"></i></span>'
      : list.map((x, k) => `<button type="button" class="gal-dot" data-act="gal.ssGo" data-i="${k}" aria-label="Ke Hari ke-${x.day}"></button>`).join('');
    const html = `<div class="gal-ov gal-ss is-playing" role="dialog" aria-modal="true" aria-label="Putar progres" tabindex="-1">
      <header class="gal-top">
        <span class="gal-title"><b>Putar progres</b><small data-ref="sub">Hari ke-1 sampai Hari ke-${list[list.length - 1].day}</small></span>
        <span class="gal-count" data-ref="count"></span>
        <button type="button" class="gal-ib" data-act="gal.close" aria-label="Tutup">${I('x')}</button>
      </header>
      <div class="gal-ss-stage" data-ref="stage">
        <figure class="gal-ss-slide" data-ref="s0"></figure>
        <figure class="gal-ss-slide" data-ref="s1"></figure>
      </div>
      <p class="gal-ss-cap" data-ref="cap"></p>
      <div class="gal-ss-dots${many ? ' is-many' : ''}" data-ref="dots">${dots}</div>
      <div class="gal-ss-ctrl">
        <button type="button" class="gal-ib" data-act="gal.ssPrev" aria-label="Sebelumnya">${G('prev')}</button>
        <button type="button" class="gal-ib is-big" data-act="gal.ssToggle" data-ref="tg" aria-label="Jeda">${G('pause')}</button>
        <button type="button" class="gal-ib" data-act="gal.ssNext" aria-label="Berikutnya">${G('next')}</button>
      </div>
    </div>`;
    const s = mount('ss', html);
    if (!s) return;
    Object.assign(s, { list, i: -1, playing: true, ended: false, token: 0, flip: 0, slides: [s.ref.s0, s.ref.s1] });
    s.dots = [...s.root.querySelectorAll('.gal-dot')];
    swipe(s.ref.stage, s, () => ssStep(s, 1), () => ssStep(s, -1));
    list.slice(0, 3).forEach((x) => getPhoto(x.photo, 'thumb'));
    ssShow(s, 0, 1);
  }

  async function ssShow(s, i, dir) {
    if (!alive(s)) return teardown(s);
    clearTimeout(s.timer);
    const token = ++s.token;
    const x = s.list[i];
    let url = peek(x.photo, 'full') || peek(x.photo, 'thumb');
    if (!url) url = (await getPhoto(x.photo, 'thumb')) || (await getPhoto(x.photo, 'full'));
    if (s.dead || token !== s.token) return;
    if (!url) { // foto belum tersedia: lewati
      if (i + dir >= 0 && i + dir < s.list.length) return ssShow(s, i + dir, dir);
      return;
    }
    const slide = s.slides[s.flip], old = s.slides[s.flip ^ 1];
    s.flip ^= 1;
    const h = hash(x.id);
    slide.innerHTML = `<div class="gal-ss-print" style="--r:${((((h % 1000) / 1000) - 0.5) * 3).toFixed(2)}deg">
      <span class="gal-tape ${TAPES[(h >>> 10) % TAPES.length]}" aria-hidden="true"></span>
      <div class="gal-ss-clip"><img class="gal-ss-img" alt="${esc(`Hari ke-${x.day}`)}" draggable="false" style="transform-origin:${KB[i % KB.length]}"></div>
      <figcaption>Hari ke-${x.day}</figcaption>
    </div>`;
    const img = slide.querySelector('img');
    img.src = url;
    try { if (img.decode) await img.decode(); } catch (e) { /* tetap tampilkan */ }
    if (s.dead || token !== s.token) return;
    if (img.naturalWidth) slide.style.setProperty('--ar', (img.naturalWidth / img.naturalHeight).toFixed(4));
    img.classList.add('is-kb');
    old.classList.remove('is-on');
    slide.classList.add('is-on');
    s.i = i;
    const n = s.list.length;
    s.ref.count.textContent = `${i + 1} / ${n}`;
    s.ref.cap.innerHTML = `<b>${dLong(x.date)}</b>${x.minutes ? ` · ${minsLong(x.minutes)}` : ''}${x.note ? `<span>${esc(x.note)}</span>` : ''}`;
    if (s.dots.length) {
      s.dots.forEach((d, k) => { d.classList.toggle('is-on', k === i); d.classList.toggle('is-past', k < i); });
    } else if (s.ref.fill) s.ref.fill.style.width = `${((i + 1) / n) * 100}%`;
    // naikkan ke versi penuh kalau ada, dan siapkan slide berikutnya
    if (!peek(x.photo, 'full')) {
      getPhoto(x.photo, 'full').then((f) => {
        if (!f || s.dead || s.i !== i || !img.isConnected) return;
        const pre = new Image(); pre.src = f;
        (pre.decode ? pre.decode() : Promise.resolve()).catch(() => {}).then(() => { if (img.isConnected) img.src = f; });
      });
    }
    const nx = s.list[i + 1];
    if (nx) { getPhoto(nx.photo, 'thumb'); getPhoto(nx.photo, 'full'); }
    if (i >= n - 1 && s.playing) ssEnd(s);
    else if (s.playing) s.timer = setTimeout(() => ssShow(s, s.i + 1, 1), SLIDE_MS);
    ssUI(s);
  }

  function ssEnd(s) {
    s.playing = false;
    s.ended = true;
    clearTimeout(s.timer);
    s.ref.sub.textContent = 'Lihat, sudah sejauh ini!';
  }

  function ssUI(s) {
    s.root.classList.toggle('is-playing', s.playing);
    s.root.classList.toggle('is-end', s.ended);
    const tg = s.ref.tg;
    const mode = s.playing ? 'pause' : s.ended ? 'again' : 'play';
    if (tg.dataset.mode === mode) return;
    tg.dataset.mode = mode;
    tg.innerHTML = mode === 'pause' ? G('pause') : mode === 'again' ? I('repeat') : G('play');
    tg.setAttribute('aria-label', mode === 'pause' ? 'Jeda' : mode === 'again' ? 'Putar ulang' : 'Putar');
  }

  function ssToggle(s) {
    if (s.ended || (!s.playing && s.i >= s.list.length - 1)) {
      s.ended = false; s.playing = true;
      s.ref.sub.textContent = `Hari ke-1 sampai Hari ke-${s.list[s.list.length - 1].day}`;
      ssShow(s, 0, 1);
      ssUI(s);
      return;
    }
    s.playing = !s.playing;
    clearTimeout(s.timer);
    if (s.playing) s.timer = setTimeout(() => ssShow(s, s.i + 1, 1), SLIDE_MS * 0.6);
    ssUI(s);
  }

  function ssStep(s, d) {
    const j = s.i + d;
    if (j < 0 || j >= s.list.length) return;
    if (s.ended && d < 0) { s.ended = false; s.ref.sub.textContent = `Hari ke-1 sampai Hari ke-${s.list[s.list.length - 1].day}`; ssUI(s); }
    ssShow(s, j, d);
  }

  /* ---------- API ---------- */
  function setView(el) {
    const v = el && el.dataset.v === 'line' ? 'line' : 'wall';
    try { localStorage.setItem(VIEW_KEY, v); } catch (e) { /* private mode */ }
    const root = (el && el.closest('.gal-root')) || document.querySelector('.gal-root');
    if (!root) { if (app().render) app().render(); return; }
    if (root.dataset.view === v) return;
    root.dataset.view = v;
    const seg = root.querySelector('.gal-seg');
    if (seg) {
      seg.dataset.v = v;
      seg.querySelectorAll('[data-v]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.v === v)));
    }
    const body = root.querySelector('.gal-body');
    const m = model();
    body.innerHTML = v === 'line' ? lineHTML(m) : wallHTML(m, null);
    body.classList.remove('is-swap');
    void body.offsetWidth;
    body.classList.add('is-swap');
    hydrate(body);
  }

  const ACTS = {
    open: (el) => open(el.dataset.id),
    view: (el) => setView(el),
    compare: () => compare(),
    play: () => play(),
    close: () => close(),
    lbPrev: () => lbStep(cur('lb'), -1),
    lbNext: () => lbStep(cur('lb'), 1),
    lbDel: () => {
      const s = cur('lb');
      if (!s) return;
      s.ref.confirm.hidden = false;
      const no = s.ref.confirm.querySelector('[data-act="gal.lbDelNo"]');
      if (no) no.focus();
    },
    lbDelNo: () => { const s = cur('lb'); if (s) { s.ref.confirm.hidden = true; s.root.focus({ preventScroll: true }); } },
    lbDelYes: () => { const s = cur('lb'); if (s) lbDelete(s); },
    cmpSwap: () => {
      const s = cur('cmp');
      if (!s) return;
      [s.a, s.b] = [s.b, s.a];
      s.ref.selA.value = s.a.id; s.ref.selB.value = s.b.id;
      cmpLayer(s, 'a'); cmpLayer(s, 'b'); cmpFoot(s);
    },
    ssPrev: () => { const s = cur('ss'); if (s) ssStep(s, -1); },
    ssNext: () => { const s = cur('ss'); if (s) ssStep(s, 1); },
    ssToggle: () => { const s = cur('ss'); if (s) ssToggle(s); },
    ssGo: (el) => { const s = cur('ss'); const j = +el.dataset.i; if (s && j >= 0 && j < s.list.length && j !== s.i) ssShow(s, j, j > s.i ? 1 : -1); },
  };

  function act(op, el, ev) {
    const f = ACTS[op];
    if (f) f(el, ev);
  }

  function change(op, el) {
    const s = cur('cmp');
    if (!s || !el) return;
    if (op === 'cmpA') cmpPick(s, 'a', el.value);
    else if (op === 'cmpB') cmpPick(s, 'b', el.value);
  }

  window.Gallery = { section, hydrate, act, change, open, form() {} };
})();
