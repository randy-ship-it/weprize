/**
 * POST /api/partners — partnership intake (charities, addiction and gambling-support orgs, sponsors, others).
 * Honeypot + rate limit, stored in partner_inquiries, optional Resend notification to the ops inbox.
 */
import { Router } from 'express'
import { createHash, randomUUID } from 'node:crypto'

export const ORG_TYPES = ['charity_nfp', 'addiction_gambling_support', 'brand_sponsor', 'other']
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/
const BLOCKED_RECIPIENT = /randy|gilling|silverbirch|chiltenhall/i
const WINDOW_MS = 60 * 60 * 1000
const MAX_PER_WINDOW = 5
const hits = new Map() // ipHash -> number[] (best-effort per instance; DB count is the shared limit)

const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max)

export function normalizeWebsite(v) {
  const raw = clean(v, 200)
  if (!raw) return ''
  const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`
  try {
    const u = new URL(withProto)
    if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.')) return null
    return u.toString().slice(0, 200)
  } catch {
    return null
  }
}

/** Pure validation so it can be unit-tested. */
export function validateInquiry(body = {}) {
  const org_name = clean(body.org_name, 160)
  const contact_name = clean(body.contact_name, 120)
  const email = clean(body.email, 254).toLowerCase()
  const website = normalizeWebsite(body.website)
  const org_type = clean(body.org_type, 40)
  const message = clean(body.message, 2000)
  const errors = {}
  if (org_name.length < 2) errors.org_name = 'Enter your organization name.'
  if (contact_name.length < 2) errors.contact_name = 'Enter a contact name.'
  if (!EMAIL_RE.test(email)) errors.email = 'Enter a valid email.'
  if (website === null) errors.website = 'Enter a valid website, like example.org.'
  if (!ORG_TYPES.includes(org_type)) errors.org_type = 'Choose an organization type.'
  if (message.length < 10) errors.message = 'Tell us a little about how we could work together.'
  if (body.consent !== true) errors.consent = 'Please agree so we can contact you.'
  if (Object.keys(errors).length) return { ok: false, errors }
  return { ok: true, value: { org_name, contact_name, email, website: website || '', org_type, message } }
}

function clientIp(req) {
  const xff = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()
  return xff || req.socket?.remoteAddress || 'unknown'
}
const ipHashOf = (ip) => createHash('sha256').update(`weprize-partners:${ip}`).digest('hex').slice(0, 32)

function memLimited(key, now = Date.now()) {
  const arr = (hits.get(key) || []).filter((t) => now - t < WINDOW_MS)
  if (arr.length >= MAX_PER_WINDOW) {
    hits.set(key, arr)
    return true
  }
  arr.push(now)
  hits.set(key, arr)
  return false
}

export function opsRecipient(env = process.env) {
  const raw = env.PARTNER_NOTIFY_EMAIL || env.RESEND_FROM || ''
  const m = String(raw).match(/<([^>]+)>/)
  const addr = (m ? m[1] : String(raw)).trim()
  if (!addr.includes('@') || BLOCKED_RECIPIENT.test(addr)) return null
  return addr
}

async function notifyOps(row) {
  const key = process.env.RESEND_API_KEY
  const from = process.env.RESEND_FROM
  const to = opsRecipient()
  if (!key || !from || !to) return { sent: false, reason: 'resend_not_configured' }
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: row.email,
        subject: `[WePrize partner] ${row.org_type.replace(/_/g, ' ')}: ${row.org_name}`.slice(0, 200),
        text: [
          `Organization: ${row.org_name}`,
          `Type: ${row.org_type}`,
          `Contact: ${row.contact_name} <${row.email}>`,
          `Website: ${row.website || '(none)'}`,
          '',
          row.message,
          '',
          `Inquiry id: ${row.id}`,
        ].join('\n'),
      }),
    })
    return { sent: r.ok, reason: r.ok ? null : `resend_${r.status}` }
  } catch (err) {
    console.warn('[partners/notify]', err?.message || err)
    return { sent: false, reason: 'resend_error' }
  }
}

export function createPartnerInquiriesRouter({ getStore }) {
  const router = Router()
  router.post('/partners', async (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {}
      // Honeypot: real people never fill the hidden field. Pretend success so bots learn nothing.
      if (clean(body.hp, 200)) return res.status(201).json({ ok: true })
      const ipHash = ipHashOf(clientIp(req))
      if (memLimited(ipHash)) return res.status(429).json({ error: 'rate_limited', message: 'Too many submissions. Try again in an hour.' })
      const v = validateInquiry(body)
      if (!v.ok) return res.status(400).json({ error: 'invalid', errors: v.errors })
      const store = await getStore()
      if (typeof store.createPartnerInquiry !== 'function') return res.status(503).json({ error: 'store_unavailable' })
      const since = new Date(Date.now() - WINDOW_MS).toISOString()
      if ((await store.countPartnerInquiriesSince(ipHash, since)) >= MAX_PER_WINDOW) {
        return res.status(429).json({ error: 'rate_limited', message: 'Too many submissions. Try again in an hour.' })
      }
      const row = { id: randomUUID(), ...v.value, ip_hash: ipHash, status: 'new', created_at: new Date().toISOString() }
      await store.createPartnerInquiry(row)
      const mail = await notifyOps(row)
      res.status(201).json({ ok: true, id: row.id, notified: mail.sent })
    } catch (err) {
      console.error('[partners]', err?.message || err)
      res.status(500).json({ error: 'server_error', message: 'Could not save that. Try again in a minute.' })
    }
  })
  return router
}
