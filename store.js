/* Penyimpanan data di perangkat (localStorage + IndexedDB untuk foto).
   Versi ini lokal saja: sinkron antar HP belum aktif, tapi API-nya sudah
   sama dengan yang dipakai app.js supaya nanti tinggal diisi. */
(() => {
  'use strict';

  // Kunci penyimpanan sengaja tetap 'lavendaily:*' (nama lama) supaya data di HP tidak hilang.
  const KEY = 'lavendaily:v2';
  const META = 'lavendaily:meta';
  const V1 = 'lavendaily:v1';
  const COLLS = ['settings', 'presets', 'cards', 'eng', 'draw', 'cali', 'lessons'];
  const STAMPS = ['heart', 'flower', 'star', 'bunny', 'strawberry', 'crown'];

  const pad = (n) => String(n).padStart(2, '0');
  const ds = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => ds(new Date());
  const addDays = (s, n) => { const [y, m, d] = s.split('-').map(Number); const x = new Date(y, m - 1, d + n); return ds(x); };
  const clone = (o) => JSON.parse(JSON.stringify(o));

  const DEFAULTS = () => ({
    me: 'Aku', partner: 'Sayang', homeTitle: 'arve lilaaa', targetBand: 7, targetDate: addDays(today(), 90),
    newPerDay: 10, direction: 'mix', freeze: 1, rewardDays: 30, rewardText: 'Date ke tempat pilihan dia',
    started: today(), startUnit: 'l1u01', startStage: 'A', placement: null, autoBackup: true,
    notify: false, notifyHour: 19,
  });

  /* ---------- data ---------- */
  let DB = {};
  let meta = {};
  let lastT = 0;
  const stamp = () => { const t = Math.max(Date.now(), lastT + 1); lastT = t; return t; };
  const coll = (c) => (DB[c] || (DB[c] = {}));

  function readJSON(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  let saveTimer = null;
  function persist() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flush, 120);
  }
  function flush() {
    clearTimeout(saveTimer);
    try { localStorage.setItem(KEY, JSON.stringify(DB)); }
    catch (e) { console.error('Gagal menyimpan data', e); }
  }
  addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });

  function saveMeta() { try { localStorage.setItem(META, JSON.stringify(meta)); } catch (e) { /* abaikan */ } }

  /* ---------- event ---------- */
  const handlers = { change: [], status: [] };
  let changeQueued = false;
  function emitChange(remote) {
    if (changeQueued) return;
    changeQueued = true;
    Promise.resolve().then(() => {
      changeQueued = false;
      for (const fn of handlers.change) { try { fn({ remote: !!remote }); } catch (e) { console.error(e); } }
    });
  }

  /* ---------- operasi record ---------- */
  const live = (r) => r && !r._d;
  function get(c, id) { const r = coll(c)[id]; return live(r) ? r : null; }
  function all(c) { return Object.values(coll(c)).filter(live); }
  function put(c, id, obj) {
    coll(c)[id] = Object.assign({}, obj, { id, _t: stamp() });
    delete coll(c)[id]._d;
    persist();
    emitChange(false);
    return coll(c)[id];
  }
  function patch(c, id, partial) {
    const cur = get(c, id) || {};
    return put(c, id, Object.assign({}, cur, partial));
  }
  function del(c, id) {
    if (!coll(c)[id]) return;
    coll(c)[id] = { id, _t: stamp(), _d: 1 };
    persist();
    emitChange(false);
  }
  function settings() { return Object.assign(DEFAULTS(), get('settings', 'main') || {}); }

  /* ---------- foto (IndexedDB) ---------- */
  let dbp = null;
  function idb() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open('lavendaily');
      r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('photos')) r.result.createObjectStore('photos', { keyPath: 'id' }); };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return dbp;
  }
  async function run(mode, fn) {
    const db = await idb();
    return new Promise((res, rej) => {
      const tx = db.transaction('photos', mode);
      const req = fn(tx.objectStore('photos'));
      tx.oncomplete = () => res(req && req.result);
      tx.onerror = () => rej(tx.error);
    });
  }
  function loadImage(src) {
    return new Promise((res, rej) => {
      const url = typeof src === 'string' ? src : URL.createObjectURL(src);
      const img = new Image();
      img.onload = () => { if (typeof src !== 'string') URL.revokeObjectURL(url); res(img); };
      img.onerror = () => { if (typeof src !== 'string') URL.revokeObjectURL(url); rej(new Error('image')); };
      img.src = url;
    });
  }
  function shrink(img, max, q) {
    const s = Math.min(1, max / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round((img.naturalWidth || img.width) * s));
    c.height = Math.max(1, Math.round((img.naturalHeight || img.height) * s));
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', q);
  }
  const pid = () => 'p_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const photos = {
    async save(file) {
      const img = await loadImage(file);
      const id = pid();
      await run('readwrite', (s) => s.put({ id, full: shrink(img, 1600, 0.82), thumb: shrink(img, 480, 0.75) }));
      return id;
    },
    async put(id, full) {
      let thumb = full;
      try { thumb = shrink(await loadImage(full), 480, 0.75); } catch (e) { /* pakai ukuran penuh */ }
      await run('readwrite', (s) => s.put({ id, full, thumb }));
    },
    async get(id, size) {
      if (!id) return null;
      const r = await run('readonly', (s) => s.get(id)).catch(() => null);
      if (!r) return null;
      const full = r.full || r.data || null;
      if (size !== 'thumb') return full;
      if (r.thumb) return r.thumb;
      // foto lama (v1) belum punya thumbnail: buat sekali lalu simpan
      if (!full) return null;
      try {
        const thumb = shrink(await loadImage(full), 480, 0.75);
        await run('readwrite', (s) => s.put({ id, full, thumb }));
        return thumb;
      } catch (e) { return full; }
    },
    del: (id) => run('readwrite', (s) => s.delete(id)).catch(() => {}),
    all: () => run('readonly', (s) => s.getAll()).catch(() => []),
    pending: () => 0,
  };

  /* ---------- pindah dari data v1 ---------- */
  function migrateV1(v1) {
    const t = () => stamp();
    const out = {};
    const add = (c, id, v) => { (out[c] || (out[c] = {}))[id] = Object.assign({}, v, { id, _t: t() }); };
    const s = v1.settings || {};
    add('settings', 'main', Object.assign(DEFAULTS(), s, { started: v1.started || today(), homeTitle: 'arve lilaaa', startUnit: 'l1u01', autoBackup: true }));
    if (Array.isArray(v1.presets) && v1.presets.length) add('presets', 'main', { list: v1.presets });
    for (const w of v1.words || []) {
      add('cards', 'w_' + w.id, {
        src: 'custom', unit: null, kind: 'custom', en: w.en || '', arti: w.meaning || '', ex: w.ex || '', exArti: w.exId || '',
        type: w.type || 'kata', box: w.box || 0, intro: w.intro || null, due: w.due || null,
        right: w.right || 0, wrong: w.wrong || 0, added: w.added || v1.started || today(),
      });
    }
    for (const [date, day] of Object.entries(v1.log || {})) {
      if (day.eng) add('eng', date, Object.assign({}, day.eng, { stamp: STAMPS.includes(day.eng.stamp) ? day.eng.stamp : 'heart' }));
      for (const e of (day.draw && day.draw.entries) || []) add('draw', e.id, { date, minutes: e.minutes || 0, note: e.note || '', photo: e.photo || null });
      for (const e of (day.cali && day.cali.items) || []) add('cali', e.id, { date, name: e.name, sets: e.sets, reps: e.reps });
    }
    return out;
  }

  /* ---------- export / import ---------- */
  function exportAll() {
    const strip = (c) => all(c).map(clone);
    return {
      app: 'sakuradaily', version: 2, exportedAt: new Date().toISOString(),
      settings: settings(), presets: (get('presets', 'main') || {}).list || [],
      cards: strip('cards'), eng: strip('eng'), draw: strip('draw'), cali: strip('cali'), lessons: strip('lessons'),
    };
  }
  function importAll(obj, opt) {
    const mode = (opt && opt.mode) || 'merge';
    if (mode === 'replace') DB = {};
    const take = (c, r) => {
      if (!r || !r.id) return;
      const cur = coll(c)[r.id];
      if (mode === 'merge' && cur && (cur._t || 0) > (r._t || 0)) return;
      coll(c)[r.id] = Object.assign({}, r, { _t: r._t || stamp() });
    };
    if (obj.settings) take('settings', Object.assign({}, obj.settings, { id: 'main' }));
    if (Array.isArray(obj.presets) && obj.presets.length) take('presets', { id: 'main', list: obj.presets });
    for (const c of ['cards', 'eng', 'draw', 'cali', 'lessons']) for (const r of obj[c] || []) take(c, r);
    flush();
    emitChange(true);
    return Promise.resolve();
  }
  async function wipe() {
    DB = {};
    flush();
    await run('readwrite', (s) => s.clear()).catch(() => {});
    emitChange(true);
  }

  /* ---------- sinkron: belum aktif ---------- */
  const off = () => Promise.reject(new Error('sync_off'));
  const sync = {
    key: () => null,
    pretty: (k) => String(k || '').replace(/(.{4})(?=.)/g, '$1-'),
    status: () => 'off',
    lastAt: () => null,
    create: off,
    join: off,
    leave: () => {},
    now: () => Promise.resolve(),
    link: () => location.origin + '/',
  };

  /* ---------- muat awal ---------- */
  const ready = (async () => {
    meta = readJSON(META) || {};
    const saved = readJSON(KEY);
    if (saved && typeof saved === 'object') DB = saved;
    else {
      const v1 = readJSON(V1);
      if (v1 && typeof v1 === 'object') {
        try {
          DB = migrateV1(v1);
          localStorage.setItem(V1 + '-migrated', JSON.stringify(v1));
          flush();
        } catch (e) { console.error('Migrasi v1 gagal', e); DB = {}; }
      }
    }
    for (const c of COLLS) coll(c);
    for (const c of COLLS) for (const r of Object.values(DB[c])) if (r._t > lastT) lastT = r._t;
  })();

  // ubah state v1 (mis. dari file backup lama) ke bentuk exportAll()
  function fromV1(state) {
    const o = migrateV1(state || {});
    const list = (c) => Object.values(o[c] || {});
    return {
      app: 'sakuradaily', version: 2, exportedAt: new Date().toISOString(),
      settings: (o.settings || {}).main || DEFAULTS(), presets: ((o.presets || {}).main || {}).list || [],
      cards: list('cards'), eng: list('eng'), draw: list('draw'), cali: list('cali'), lessons: [],
    };
  }

  window.Store = {
    ready, get, all, put, patch, del, settings, sync, photos, exportAll, importAll, wipe, fromV1,
    on(ev, fn) { (handlers[ev] || (handlers[ev] = [])).push(fn); },
    meta(k, v) {
      if (arguments.length < 2) return meta[k] == null ? null : meta[k];
      meta[k] = v;
      saveMeta();
      return v;
    },
  };
})();
