/**
 * Launch-readiness API: first-party event log, partner postback, free entry requests, survey opt-in, business leads.
 * Own small pg pool (DATABASE_URL). With no DATABASE_URL it logs and keeps a bounded in-memory list (dev only).
 * Never stores card data. Never calls anything but PARTNER_POSTBACK_URL (empty = off).
 */
import { Router } from 'express'
import { createHash, randomUUID } from 'node:crypto'
import pg from 'pg'
import { normalizeConsentEmail, newSessionHash } from './audience-consent.js'
import { QUEBEC_MSG, isQuebec } from './geo.js'

export const EVENT_NAMES = new Set([
  'page_view',
  'free_entry_start',
  'free_entry_submit',
  'signup',
  'contest_entry',
  'paid_tier_waitlist',
  'paid_checkout_click',
  'survey_opt_in',
  'business_lead',
])
/** Events that are recorded by the server itself (authoritative) and may trigger the partner postback. */
export const POSTBACK_EVENTS = new Set(['signup', 'contest_entry', 'paid', 'survey_opt_in'])
const CLIENT_EVENTS = new Set(['page_view', 'free_entry_start', 'free_entry_submit', 'paid_tier_waitlist', 'paid_checkout_click'])

export const FREE_ENTRY_CONSENT_TEXT =
  'I agree that WePrize may use my email to enter me in this free contest and email me about my entry. I can withdraw at any time at hello@weprize.net or with the unsubscribe link in any email.'
export const SURVEY_SHARE_CONSENT_TEXT =
  'I agree that WePrize may share my survey answers and email with sponsors and advertisers in these categories: consumer brands, retail, travel, financial services and health and wellness. I can withdraw this at any time at hello@weprize.net.'
export const CONSENT_VERSION = 'v1-2026-12-09-draft'

const clean = (v, max = 120) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max)
const token = (v, max = 80) => String(v ?? '').replace(/[^\w.\-+:~ ]/g, '').trim().slice(0, max)
const ipHash = (req) => createHash('sha256').update(`weprize-launch:${String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim()}`).digest('hex').slice(0, 24)

export function cleanAttr(a) {
  const o = a && typeof a === 'object' ? a : {}
  const out = {}
  for (const k of ['src', 'pid', 'cid', 'utm_source', 'utm_medium', 'utm_campaign']) {
    const v = token(o[k])
    if (v) out[k] = v
  }
  return out
}

let pool = null
let ready = null
const mem = { events: [], free_entries: [], survey: [], leads: [] }

function getPool() {
  if (pool !== null) return pool
  const url = process.env.DATABASE_URL
  pool = url ? new pg.Pool({ connectionString: url, max: 2, ssl: /localhost|127\.0\.0\.1/.test(url) ? false : { rejectUnauthorized: false } }) : false
  return pool
}

async function db() {
  const p = getPool()
  if (!p) return null
  if (!ready) {
    ready = p
      .query(`
CREATE TABLE IF NOT EXISTS weprize_events (
  id TEXT PRIMARY KEY, event TEXT NOT NULL, path TEXT, src TEXT, pid TEXT, cid TEXT,
  utm_source TEXT, utm_medium TEXT, utm_campaign TEXT, props JSONB, ip_hash TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS weprize_events_event_idx ON weprize_events (event, created_at);
CREATE TABLE IF NOT EXISTS weprize_free_entries (
  id TEXT PRIMARY KEY, email TEXT NOT NULL, contest_slug TEXT NOT NULL, contest_name TEXT, sponsor TEXT, rules_url TEXT,
  status TEXT NOT NULL DEFAULT 'requested', consent_text TEXT NOT NULL, consent_version TEXT NOT NULL, attr JSONB, ip_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS weprize_survey_optins (
  id TEXT PRIMARY KEY, email TEXT NOT NULL, interests TEXT, region TEXT, age_band TEXT, share_consent BOOLEAN NOT NULL,
  consent_text TEXT, consent_version TEXT, consent_at TIMESTAMPTZ, withdrawn_at TIMESTAMPTZ, attr JSONB, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS weprize_business_leads (
  id TEXT PRIMARY KEY, company TEXT NOT NULL, role TEXT, email TEXT NOT NULL, budget_band TEXT, goal TEXT, attr JSONB, ip_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now());`)
      .catch((e) => {
        ready = null
        throw e
      })
  }
  await ready
  return p
}

async function insert(table, row) {
  try {
    const p = await db()
    if (!p) {
      const list = mem[table.replace('weprize_', '')] || (mem[table] = [])
      list.push(row)
      if (list.length > 500) list.shift()
      return
    }
    const keys = Object.keys(row)
    const vals = keys.map((k) => (row[k] && typeof row[k] === 'object' ? JSON.stringify(row[k]) : row[k]))
    await p.query(`INSERT INTO ${table} (${keys.join(',')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(',')})`, vals)
  } catch (err) {
    console.error('[launch/insert]', table, err?.message || err)
    throw err
  }
}

/** Fire-and-forget partner postback. PARTNER_POSTBACK_URL empty = off. Body is exactly {event,pid,cid,ts}. */
export async function postback(event, attr = {}) {
  const url = process.env.PARTNER_POSTBACK_URL
  if (!url || !POSTBACK_EVENTS.has(event)) return { sent: false, reason: url ? 'event_not_postback' : 'off' }
  if (!attr.pid && attr.src !== 'frontdoorplus') return { sent: false, reason: 'not_partner_traffic' }
  try {
    const ac = new AbortController()
    const t = setTimeout(() => ac.abort(), 4000)
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ event, pid: attr.pid || '', cid: attr.cid || '', ts: new Date().toISOString() }),
      signal: ac.signal,
    })
    clearTimeout(t)
    return { sent: r.ok, reason: r.ok ? null : `http_${r.status}` }
  } catch (err) {
    console.warn('[launch/postback]', err?.message || err)
    return { sent: false, reason: 'error' }
  }
}

/** Authoritative server-side event: stored, logged, and postbacked when it is a postback event. */
export async function recordEvent(event, attr = {}, props = {}, path = null, req = null) {
  const a = cleanAttr(attr)
  try {
    await insert('weprize_events', {
      id: randomUUID(), event, path: path ? clean(path, 200) : null, src: a.src || null, pid: a.pid || null, cid: a.cid || null,
      utm_source: a.utm_source || null, utm_medium: a.utm_medium || null, utm_campaign: a.utm_campaign || null,
      props: Object.keys(props).length ? props : null, ip_hash: req ? ipHash(req) : null,
    })
  } catch {
    /* logged in insert; never block the user flow on analytics */
  }
  console.log('[event]', JSON.stringify({ event, ...a }))
  void postback(event, a)
}

const hits = new Map()
function limited(req, max = 30, windowMs = 60_000, route = 'x') {
  const k = `${route}:${ipHash(req)}`
  const now = Date.now()
  const arr = (hits.get(k) || []).filter((t) => now - t < windowMs)
  arr.push(now)
  hits.set(k, arr)
  if (hits.size > 5000) hits.clear()
  return arr.length > max
}

export function paidCheckoutOpen(env = process.env) {
  return env.WEPRIZE_PAID_CHECKOUT === '1'
}

const AGE_BANDS = ['18-24', '25-34', '35-44', '45-54', '55-64', '65+']
const BUDGET_BANDS = ['under-5k', '5k-25k', '25k-100k', '100k+', 'not-sure']
const REGIONS = new Set(['AB', 'BC', 'MB', 'NB', 'NL', 'NS', 'NT', 'NU', 'ON', 'PE', 'SK', 'YT', 'US', 'OTHER'])

export function createLaunchRouter() {
  const r = Router()

  r.get('/config', (_req, res) => {
    res.set('cache-control', 'no-store')
    res.json({ paid_checkout: paidCheckoutOpen(), postback: Boolean(process.env.PARTNER_POSTBACK_URL) })
  })

  r.post('/events', async (req, res) => {
    if (limited(req, 120, 60_000, 'events')) return res.status(429).json({ ok: false })
    const b = req.body && typeof req.body === 'object' ? req.body : {}
    const event = clean(b.event, 40)
    if (!CLIENT_EVENTS.has(event)) return res.status(400).json({ ok: false, error: 'unknown_event' })
    await recordEvent(event, b.attr, {}, b.path, req)
    res.status(202).json({ ok: true })
  })

  /** Free entry request: email + unticked consent + one contest. Records signup + contest_entry (a request, not a brand receipt). */
  r.post('/free-entry', async (req, res) => {
    try {
      if (limited(req, 10, 60_000, 'free')) return res.status(429).json({ error: 'rate_limited', message: 'Too many tries. Wait a minute and try again.' })
      const b = req.body && typeof req.body === 'object' ? req.body : {}
      if (clean(b.hp, 50)) return res.status(201).json({ ok: true })
      const email = normalizeConsentEmail(b.email)
      if (!email) return res.status(400).json({ error: 'invalid_email', message: 'Enter a valid email.' })
      if (b.consent !== true) return res.status(400).json({ error: 'consent_required', message: 'Tick the box so we can enter you.' })
      const slug = token(b.contest_slug, 120)
      if (!slug) return res.status(400).json({ error: 'contest_required', message: 'Pick a contest.' })
      const attr = cleanAttr(b.attr)
      const { getStore } = await import('./db.js')
      const store = await getStore()
      let existing = false
      try {
        const c = await store.recordAudienceConsent({
          email, source: 'free_entry', planInterest: null, consentVersion: `free_entry:${CONSENT_VERSION}`, sessionHash: newSessionHash(email),
        })
        existing = Boolean(c.existing)
      } catch (err) {
        // The consent text, version and time are also stored on the free-entry row, so a missing audience store (local JSON dev store) is not fatal.
        console.warn('[free-entry] audience consent not recorded:', err?.message || err)
      }
      const id = randomUUID()
      await insert('weprize_free_entries', {
        id, email, contest_slug: slug, contest_name: clean(b.contest_name, 200), sponsor: clean(b.sponsor, 120), rules_url: clean(b.rules_url, 300),
        status: 'requested', consent_text: FREE_ENTRY_CONSENT_TEXT, consent_version: CONSENT_VERSION, attr, ip_hash: ipHash(req),
      })
      if (!existing) await recordEvent('signup', attr, {}, '/free-entry', req)
      await recordEvent('contest_entry', attr, { slug }, '/free-entry', req)
      res.status(201).json({ ok: true, id, existing, status: 'requested' })
    } catch (err) {
      console.error('[free-entry]', err?.message || err)
      res.status(500).json({ error: 'server_error', message: 'Could not save that. Try again in a minute.' })
    }
  })

  /** Survey after first entry. Skippable. Share consent is separate, unticked by default, stored with text, version and time. */
  r.post('/survey/optin', async (req, res) => {
    try {
      if (limited(req, 10, 60_000, 'survey')) return res.status(429).json({ error: 'rate_limited' })
      const b = req.body && typeof req.body === 'object' ? req.body : {}
      const email = normalizeConsentEmail(b.email)
      if (!email) return res.status(400).json({ error: 'invalid_email', message: 'Enter a valid email.' })
      const region = clean(b.region, 8).toUpperCase()
      const age = clean(b.age_band, 8)
      if (isQuebec(region)) return res.status(400).json({ error: 'not_available_in_quebec', message: QUEBEC_MSG })
      if (region && !REGIONS.has(region)) return res.status(400).json({ error: 'invalid_region' })
      if (age && !AGE_BANDS.includes(age)) return res.status(400).json({ error: 'invalid_age_band' })
      const share = b.share_consent === true
      const attr = cleanAttr(b.attr)
      await insert('weprize_survey_optins', {
        id: randomUUID(), email, interests: clean(Array.isArray(b.interests) ? b.interests.join(',') : b.interests, 300), region: region || null,
        age_band: age || null, share_consent: share, consent_text: share ? SURVEY_SHARE_CONSENT_TEXT : null,
        consent_version: share ? CONSENT_VERSION : null, consent_at: share ? new Date().toISOString() : null, attr,
      })
      if (share) await recordEvent('survey_opt_in', attr, {}, '/survey', req)
      res.status(201).json({ ok: true, shared: share })
    } catch (err) {
      console.error('[survey]', err?.message || err)
      res.status(500).json({ error: 'server_error', message: 'Could not save that. Try again in a minute.' })
    }
  })

  r.post('/business/lead', async (req, res) => {
    try {
      if (limited(req, 5, 60_000, 'biz')) return res.status(429).json({ error: 'rate_limited', message: 'Too many submissions. Try again later.' })
      const b = req.body && typeof req.body === 'object' ? req.body : {}
      if (clean(b.hp, 50)) return res.status(201).json({ ok: true })
      const email = normalizeConsentEmail(b.email)
      const company = clean(b.company, 160)
      const errors = {}
      if (company.length < 2) errors.company = 'Enter your company.'
      if (!email) errors.email = 'Enter a valid work email.'
      const budget = clean(b.budget_band, 20)
      if (budget && !BUDGET_BANDS.includes(budget)) errors.budget_band = 'Pick a budget band.'
      if (b.consent !== true) errors.consent = 'Tick the box so we can reply.'
      if (Object.keys(errors).length) return res.status(400).json({ error: 'invalid', errors })
      const attr = cleanAttr(b.attr)
      await insert('weprize_business_leads', {
        id: randomUUID(), company, role: clean(b.role, 120), email, budget_band: budget || null, goal: clean(b.goal, 1000), attr, ip_hash: ipHash(req),
      })
      await recordEvent('business_lead', attr, {}, '/business', req)
      res.status(201).json({ ok: true })
    } catch (err) {
      console.error('[business/lead]', err?.message || err)
      res.status(500).json({ error: 'server_error', message: 'Could not save that. Try again in a minute.' })
    }
  })

  return r
}
