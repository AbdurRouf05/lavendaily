/* Backup & pulihkan data. Untuk sementara formatnya JSON (satu file berisi
   semua data + foto), dan bisa membaca file backup lama dari versi pertama. */
(() => {
  'use strict';

  async function toXlsx(data) {
    const photos = [];
    for (const r of data.draw || []) {
      if (!r.photo) continue;
      const full = await Store.photos.get(r.photo, 'full').catch(() => null);
      if (full) photos.push({ id: r.photo, full });
    }
    const body = Object.assign({}, data, { photos });
    return new Blob([JSON.stringify(body)], { type: 'application/json' });
  }

  async function fromFile(file) {
    let obj;
    try { obj = JSON.parse(await file.text()); } catch (e) { throw new Error('format'); }
    if (!obj || typeof obj !== 'object') throw new Error('format');
    // v2
    // (file backup lama dari nama sebelumnya, Lavendaily, tetap bisa dipulihkan)
    if (['sakuradaily', 'lavendaily'].includes(String(obj.app).toLowerCase()) && obj.version === 2) {
      const photos = (obj.photos || []).filter((p) => p && p.id && p.full);
      const data = Object.assign({}, obj);
      delete data.photos;
      return { data, photos };
    }
    // v1: { app:'Lavendaily', v:1, state:{...}, photos:[{id,date,data}] }
    if (obj.v === 1 && obj.state) {
      const photos = (obj.photos || []).filter((p) => p && p.id && p.data).map((p) => ({ id: p.id, full: p.data }));
      return { data: Store.fromV1(obj.state), photos };
    }
    throw new Error('format');
  }

  const filename = (d) => `sakuradaily-backup-${d}.json`;

  function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  window.Backup = { toXlsx, fromFile, filename, download };
})();
