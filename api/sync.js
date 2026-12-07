// POST /api/sync  push local changes, pull everything newer than the client's cursor.
import { COLLECTIONS, ID_RE, HttpError, allow, cleanJson, fail, query, readJson, send, spaceOf } from './_lib.js';

const MAX_CHANGES = 1000;
const MAX_VALUE = 32 * 1024;
const BODY_LIMIT = 4 * 1024 * 1024;
const PAGE = 1000;
const PAGE_BYTES = 3 * 1024 * 1024; // stay well under the platform response limit

// Revisions come from a per-space counter. The UPDATE takes the row lock on the
// space, so writers in one space are serialised and a reader can never see rev N+1
// before rev N is committed (a cursor will not skip a slow writer).
const WRITE = `
with s as (
  update spaces set rev = rev + $2::bigint where id = $1::text returning rev
), w as (
  insert into records as r (space, c, i, v, t, d, rev)
  select $1::text, x.c, x.i, x.v, x.t, x.d, s.rev - $2::bigint + x.k
  from s cross join jsonb_to_recordset($3::jsonb) as x(k bigint, c text, i text, v jsonb, t bigint, d boolean)
  on conflict (space, c, i) do update
    set v = excluded.v, t = excluded.t, d = excluded.d, rev = excluded.rev
    where r.t < excluded.t
  returning r.c, r.i
)
select (select rev from s) as rev,
  (select coalesce(jsonb_agg(w.c || ':' || w.i), '[]'::jsonb) from w) as written`;

// A cursor ahead of the space (e.g. the database was restored) starts over from 0.
const READ = `
select s.rev as srev, r.c, r.i, r.v, r.t, r.d, r.rev
from spaces s
left join lateral (
  select c, i, v, t, d, rev from records
  where space = s.id and rev > (case when $2::bigint > s.rev then 0 else $2::bigint end)
  order by rev
  limit $3::int
) r on true
where s.id = $1::text
order by r.rev`;

function parseChanges(list) {
  if (list == null) return [];
  if (!Array.isArray(list)) throw new HttpError(400, 'bad_changes');
  if (list.length > MAX_CHANGES) throw new HttpError(413, 'too_many_changes');
  const byKey = new Map();
  for (const ch of list) {
    if (!ch || typeof ch !== 'object') throw new HttpError(400, 'bad_change');
    const { c, i, t } = ch;
    const d = ch.d === true || ch.d === 1;
    if (!COLLECTIONS.has(c) || typeof i !== 'string' || !ID_RE.test(i)) throw new HttpError(400, 'bad_change');
    if (!Number.isSafeInteger(t) || t <= 0) throw new HttpError(400, 'bad_change');
    let v = null;
    if (!d) {
      v = ch.v;
      if (!v || typeof v !== 'object' || Array.isArray(v)) throw new HttpError(400, 'bad_change');
      if (Buffer.byteLength(JSON.stringify(v)) > MAX_VALUE) throw new HttpError(413, 'value_too_large');
      v = cleanJson(v);
    }
    // the same record twice in one batch: keep the newest
    const k = c + ':' + i;
    const prev = byKey.get(k);
    if (!prev || prev.t <= t) byKey.set(k, { c, i, v, t, d });
  }
  let n = 0;
  return [...byKey.values()].map((x) => ({ k: ++n, ...x }));
}

export default async function handler(req, res) {
  try {
    allow(req, res, ['POST']);
    const space = spaceOf(req);
    const body = await readJson(req, BODY_LIMIT);
    const since = body.since ?? 0;
    if (!Number.isSafeInteger(since) || since < 0) throw new HttpError(400, 'bad_since');
    const changes = parseChanges(body.changes);

    if (body.create === true) {
      await query('insert into spaces (id) values ($1::text) on conflict (id) do nothing', [space]);
    }

    // records this request actually wrote (not the ones that lost to a newer copy)
    const written = new Map();
    if (changes.length) {
      const rows = await query(WRITE, [space, changes.length, JSON.stringify(changes)]);
      if (!rows.length || rows[0].rev == null) throw new HttpError(404, 'space_not_found');
      const keys = new Set(rows[0].written);
      for (const ch of changes) if (keys.has(ch.c + ':' + ch.i)) written.set(ch.c + ':' + ch.i, ch.t);
    }

    const rows = await query(READ, [space, since, PAGE + 1]);
    if (!rows.length) throw new HttpError(404, 'space_not_found');
    const spaceRev = Number(rows[0].srev);
    const recs = rows[0].c == null ? [] : rows;

    let more = recs.length > PAGE;
    let last = since > spaceRev ? 0 : since;
    let bytes = 0;
    const out = [];
    for (const r of recs.slice(0, PAGE)) {
      const ch = { c: r.c, i: r.i, v: r.d ? null : r.v, t: Number(r.t), d: !!r.d, r: Number(r.rev) };
      const size = JSON.stringify(ch).length;
      if (bytes && bytes + size > PAGE_BYTES) {
        more = true;
        break;
      }
      bytes += size;
      last = ch.r;
      // skip what this request just wrote; the client already has it
      if (written.get(ch.c + ':' + ch.i) === ch.t) continue;
      out.push(ch);
    }
    send(res, 200, { rev: more ? last : Math.max(last, spaceRev), changes: out, more });
  } catch (e) {
    fail(res, e);
  }
}
