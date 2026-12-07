// /api/photo?id=  GET (?size=thumb|full), PUT {thumb, full}, DELETE
import { ID_RE, HttpError, allow, fail, query, readJson, send, spaceOf } from './_lib.js';

const MAX_FULL = 2 * 1024 * 1024;
const MAX_THUMB = 400 * 1024;
const DATA_URL = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

function checkImage(v, max) {
  if (typeof v !== 'string' || !v) throw new HttpError(400, 'bad_image');
  if (v.length > max) throw new HttpError(413, 'too_large');
  if (!DATA_URL.test(v)) throw new HttpError(400, 'bad_image');
}

export default async function handler(req, res) {
  try {
    allow(req, res, ['GET', 'PUT', 'DELETE']);
    const space = spaceOf(req);
    const url = new URL(req.url, 'http://localhost');
    const id = url.searchParams.get('id') || '';
    if (!ID_RE.test(id)) throw new HttpError(400, 'bad_id');

    if (req.method === 'GET') {
      const size = url.searchParams.get('size') || 'thumb';
      if (size !== 'thumb' && size !== 'full') throw new HttpError(400, 'bad_size');
      const col = size === 'full' ? 'p.fullsize' : 'p.thumb';
      const rows = await query(
        `select ${col} as data from spaces s left join photos p on p.space = s.id and p.id = $2::text where s.id = $1::text`,
        [space, id],
      );
      if (!rows.length) throw new HttpError(404, 'space_not_found');
      if (!rows[0].data) throw new HttpError(404, 'not_found');
      return send(res, 200, { data: rows[0].data });
    }

    if (req.method === 'PUT') {
      const body = await readJson(req, MAX_FULL + MAX_THUMB + 64 * 1024);
      checkImage(body.full, MAX_FULL);
      checkImage(body.thumb, MAX_THUMB);
      const rows = await query(
        `insert into photos (space, id, thumb, fullsize)
         select $1::text, $2::text, $3::text, $4::text
         where exists (select 1 from spaces where id = $1::text)
         on conflict (space, id) do update set thumb = excluded.thumb, fullsize = excluded.fullsize
         returning 1 as ok`,
        [space, id, body.thumb, body.full],
      );
      if (!rows.length) throw new HttpError(404, 'space_not_found');
      return send(res, 200, { ok: true });
    }

    const rows = await query(
      `with s as (select id from spaces where id = $1::text),
       d as (delete from photos where space = (select id from s) and id = $2::text returning 1)
       select (select count(*) from s) as found, (select count(*) from d) as n`,
      [space, id],
    );
    if (!Number(rows[0]?.found)) throw new HttpError(404, 'space_not_found');
    send(res, 200, { ok: true });
  } catch (e) {
    fail(res, e);
  }
}
