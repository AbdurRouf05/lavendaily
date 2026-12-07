// Shared helpers for the /api functions (Vercel, Node.js runtime).
import { createHash } from 'node:crypto';
import { neon } from '@neondatabase/serverless';

export const COLLECTIONS = new Set(['settings', 'presets', 'cards', 'eng', 'draw', 'cali', 'lessons']);
export const ID_RE = /^[A-Za-z0-9_.:-]{1,80}$/;
const KEY_RE = /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{16}$/;

export class HttpError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
  }
}

// One statement, so it is a single round trip and runs in one transaction.
// The advisory lock stops two cold starts from racing on "create table".
const SCHEMA = `
do $$
begin
  perform pg_advisory_xact_lock(74120931);
  create table if not exists spaces (
    id text primary key,
    rev bigint not null default 0,
    created_at timestamptz not null default now()
  );
  create table if not exists records (
    space text not null references spaces(id) on delete cascade,
    c text not null,
    i text not null,
    v jsonb,
    t bigint not null,
    d boolean not null default false,
    rev bigint not null,
    primary key (space, c, i)
  );
  create index if not exists records_space_rev_idx on records (space, rev);
  create table if not exists photos (
    space text not null references spaces(id) on delete cascade,
    id text not null,
    thumb text not null,
    fullsize text not null,
    created_at timestamptz not null default now(),
    primary key (space, id)
  );
end
$$`;

let run = null; // (text, params) => Promise<rows[]>
let schema = null;

// Swap the query function (another driver or database). Resets the schema check.
export function setQuery(fn) {
  run = fn;
  schema = null;
}

function driver() {
  if (!run) {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (!url) throw new HttpError(500, 'db_not_configured');
    const sql = neon(url);
    run = (text, params) => sql.query(text, params);
  }
  return run;
}

function ensureSchema() {
  if (!schema) {
    schema = Promise.resolve()
      .then(() => driver()(SCHEMA, []))
      .catch((e) => {
        schema = null;
        throw e;
      });
  }
  return schema;
}

export async function query(text, params = []) {
  await ensureSchema();
  return driver()(text, params);
}

export function normKey(v) {
  const k = String(v ?? '').toUpperCase().replace(/[\s-]/g, '');
  return KEY_RE.test(k) ? k : null;
}

// The server only ever stores the hash of the space key.
export function spaceOf(req) {
  const key = normKey(req.headers['x-space-key']);
  if (!key) throw new HttpError(400, 'bad_key');
  return createHash('sha256').update(key).digest('hex');
}

export function allow(req, res, methods) {
  if (methods.includes(req.method)) return;
  res.setHeader('Allow', methods.join(', '));
  throw new HttpError(405, 'method_not_allowed');
}

function readRaw(req, limit) {
  if (req.readableEnded) return Promise.resolve('');
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size <= limit) chunks.push(c);
    });
    req.on('end', () => {
      if (size > limit) reject(new HttpError(413, 'too_large'));
      else resolve(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', reject);
  });
}

// Works with the body already parsed by the platform (req.body) or with a raw stream.
export async function readJson(req, limit) {
  if (Number(req.headers['content-length']) > limit) throw new HttpError(413, 'too_large');
  let body;
  try {
    body = req.body;
  } catch {
    throw new HttpError(400, 'bad_json');
  }
  if (body === undefined || body === null) body = await readRaw(req, limit);
  if (body instanceof Uint8Array) body = Buffer.from(body).toString('utf8');
  if (typeof body === 'string') {
    if (Buffer.byteLength(body) > limit) throw new HttpError(413, 'too_large');
    try {
      body = body ? JSON.parse(body) : {};
    } catch {
      throw new HttpError(400, 'bad_json');
    }
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'bad_json');
  return body;
}

// Postgres jsonb rejects \u0000 and lone surrogates; clean them instead of failing the batch.
const SUSPECT = /\\u0000|\\ud[89a-f]/i;
function cleanStr(s) {
  return s.toWellFormed().replace(/\u0000/g, '');
}
function cleanDeep(v) {
  if (typeof v === 'string') return cleanStr(v);
  if (Array.isArray(v)) return v.map(cleanDeep);
  if (v && typeof v === 'object') {
    const o = {};
    for (const k of Object.keys(v)) o[cleanStr(k)] = cleanDeep(v[k]);
    return o;
  }
  return v;
}
export function cleanJson(v) {
  const s = JSON.stringify(v);
  return SUSPECT.test(s) ? cleanDeep(v) : v;
}

export function send(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

export function fail(res, err) {
  if (err instanceof HttpError) return send(res, err.status, { error: err.message });
  console.error(err);
  send(res, 500, { error: 'server_error' });
}
