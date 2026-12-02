/**
 * Postgres-backed SpamRoast customer/token (and email/ref index) lookups.
 * Uses the existing WePrize DATABASE_URL (Neon) over Neon's HTTP SQL API,
 * same pattern as FSC, so it works in serverless and when TCP 5432 is flaky.
 * Blob remains a best-effort mirror; private blob get() has been returning
 * 429 even when the store is under quota, which broke /me and duplicate checks.
 */
const PG_PATHS = /^(c|k|e|r|shill|call|auth|sess|trk|pend|s)\//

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

let ready = null

function redact(s) {
  return String(s || '').replace(/postgresql:\/\/\S+/g, 'postgresql://[redacted]').replace(/npg_[A-Za-z0-9]+/g, 'npg_[redacted]').slice(0, 200)
}

async function q(query, params = []) {
  const url = String(process.env.DATABASE_URL || '').trim()
  if (!url) throw new Error('DATABASE_URL missing')
  const m = url.match(/@([^/:?]+)/)
  if (!m) throw new Error('DATABASE_URL host missing')
  const r = await fetch('https://' + m[1] + '/sql', {
    method: 'POST',
    headers: { 'Neon-Connection-String': url, 'content-type': 'application/json' },
    body: JSON.stringify({ query, params }),
  })
  const t = await r.text()
  if (!r.ok) throw new Error('sr pg ' + r.status + ' ' + redact(t))
  return JSON.parse(t).rows || []
}

export async function srPgReady() {
  if (!srPgEnabled()) return false
  if (!ready) {
    ready = q(SCHEMA).catch((e) => { ready = null; throw e })
  }
  await ready
  return true
}

export async function srPgGet(path) {
  if (!(await srPgReady())) return null
  const rows = await q('select data from sr_kv where path = $1', [path])
  return rows[0] ? rows[0].data : null
}

export async function srPgPut(path, obj) {
  if (!(await srPgReady())) return false
  await q(
    `insert into sr_kv(path, data, updated_at) values ($1, $2::jsonb, now())
     on conflict (path) do update set data = excluded.data, updated_at = now()`,
    [path, JSON.stringify(obj)],
  )
  return true
}

export async function srPgQuery(query, params = []) {
  if (!(await srPgReady())) return []
  return q(query, params)
}

/** Test-only. */
export function resetSrPgForTests() {
  ready = null
}
