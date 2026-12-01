/**
 * Postgres-backed SpamRoast customer/token (and email/ref index) lookups.
 * Uses the existing WePrize DATABASE_URL (Neon). Blob remains a best-effort
 * mirror; private blob get() has been returning 429 even when the store is
 * under quota, which broke /me and duplicate-signup checks.
 */
import pg from 'pg'

const PG_PATHS = /^(c|k|e|r)\//

export function srPgPath(path) {
  return PG_PATHS.test(String(path || ''))
}

export function srPgEnabled() {
  const url = process.env.DATABASE_URL
  return !!(url && String(url).trim())
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS sr_kv (
  path text PRIMARY KEY,
  data jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
`

let pool = null
let ready = null

async function getPool() {
  if (pool) return pool
  if (!srPgEnabled()) return null
  pool = new pg.Pool({
    connectionString: String(process.env.DATABASE_URL).trim(),
    ssl: process.env.PGSSL === '0' ? false : { rejectUnauthorized: false },
    max: process.env.VERCEL ? 1 : 5,
    idleTimeoutMillis: process.env.VERCEL ? 5000 : 30000,
    connectionTimeoutMillis: 10000,
  })
  return pool
}

export async function srPgReady() {
  if (!srPgEnabled()) return false
  if (!ready) {
    ready = (async () => {
      const p = await getPool()
      await p.query(SCHEMA)
    })().catch((e) => { ready = null; throw e })
  }
  await ready
  return true
}

export async function srPgGet(path) {
  if (!(await srPgReady())) return null
  const { rows } = await (await getPool()).query('select data from sr_kv where path = $1', [path])
  return rows[0] ? rows[0].data : null
}

export async function srPgPut(path, obj) {
  if (!(await srPgReady())) return false
  await (await getPool()).query(
    `insert into sr_kv(path, data, updated_at) values ($1, $2::jsonb, now())
     on conflict (path) do update set data = excluded.data, updated_at = now()`,
    [path, JSON.stringify(obj)],
  )
  return true
}

/** Test-only: close the pool so subsequent tests can change DATABASE_URL. */
export async function resetSrPgForTests() {
  if (pool) await pool.end().catch(() => {})
  pool = null
  ready = null
}
