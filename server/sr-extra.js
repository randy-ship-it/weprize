/**
 * Extra SpamRoast HTTP routes: shill-request queue, test-only line checkout,
 * SMS inbox (Bridget IG, login codes, audio requests), magic SMS/email codes,
 * dashboard, signed audio, and sponsor placement tracking.
 * No outbound calling of customer-entered numbers. No live Stripe charges.
 */
import crypto from 'node:crypto'
import { srPgGet, srPgPut, srPgQuery, srPgEnabled } from './sr-pg.js'
import { bridgetSmsReply, normalizeIg, LINE_PLANS, SHILL_CATEGORIES, SHILL_VIBES, SHILL_LENGTHS, TRACK_EVENTS, plugForPitchIdx, DEFAULT_LINEUP, PERSONAS, normalizeLineup, personaLabel, lineupPhrase, MULTI_SHILL_TAGLINE } from './sr-shill-copy.js'
import { normPhone } from './fsc-core.js'

const env = (n) => { const v = process.env[n]; return v && v.trim() ? v.trim() : null }
const SITE = 'https://spamroast.com'
const SCREENER = '+12893675302'
const secret = () => env('FSC_HOOK_SECRET') || 'x'
const hk = (x, n = 32) => crypto.createHmac('sha256', secret()).update(String(x)).digest('hex').slice(0, n)
const keyFor = (phone) => hk('sr:' + phone)
const safeEq = (a, b) => typeof a === 'string' && typeof b === 'string' && a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b))
const okEmail = (e) => /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(e)
const s = (v, n = 200) => String(v || '').trim().slice(0, n)
const twAuth = () => 'Basic ' + Buffer.from(env('FSC_TWILIO_ACCOUNT_SID') + ':' + env('FSC_TWILIO_AUTH_TOKEN')).toString('base64')

export function testStripeKey() {
  const k = env('STRIPE_TEST_SECRET_KEY') || env('STRIPE_SECRET_KEY')
  if (k && k.startsWith('sk_test_')) return k
  return null
}

export function liveChargesBlocked() {
  const k = env('STRIPE_SECRET_KEY') || ''
  const paid = env('SR_PAID_CHECKOUT') === '1'
  if (k.startsWith('sk_live') || k.startsWith('rk_live')) return !paid
  return false
}

async function smsRaw(to, body) {
  const r = await fetch('https://api.twilio.com/2010-04-01/Accounts/' + env('FSC_TWILIO_ACCOUNT_SID') + '/Messages.json', {
    method: 'POST', headers: { authorization: twAuth(), 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ To: to, From: SCREENER, Body: String(body).slice(0, 600) }).toString(), signal: AbortSignal.timeout(9000),
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error('twilio ' + r.status + ' ' + String(j.message || '').slice(0, 120))
  return j.sid
}

function twilioSigned(req, url) {
  const token = env('FSC_TWILIO_AUTH_TOKEN')
  const sig = req.headers['x-twilio-signature']
  if (!token || !sig) return false
  const params = req.body || {}
  const data = url + Object.keys(params).sort().map((k) => k + params[k]).join('')
  const exp = crypto.createHmac('sha1', token).update(data).digest('base64')
  try { return safeEq(exp, sig) } catch { return false }
}

function srFrom(role = 'hello') {
  const fallback = {
    hello: 'SpamRoast <hello@spamroast.com>',
    support: 'SpamRoast <support@spamroast.com>',
    privacy: 'SpamRoast <privacy@spamroast.com>',
  }
  const raw = String(env('SR_EMAIL_FROM') || '')
  if (/@spamroast\.com>?\s*$/i.test(raw) && !/randy|gilling|silverbirch|chiltenhall/i.test(raw)) return raw
  return fallback[role] || fallback.hello
}
async function emailCode(to, code) {
  if (!env('RESEND_API_KEY')) return false
  const from = srFrom('hello')
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + env('RESEND_API_KEY'), 'content-type': 'application/json' },
    body: JSON.stringify({ from, reply_to: 'support@spamroast.com', to: [to], subject: 'Your SpamRoast sign-in code', text: 'Your SpamRoast sign-in code is ' + code + '. It expires in 10 minutes. If you did not ask for this, ignore this email.\n\n— SpamRoast\nhello@spamroast.com' }),
    signal: AbortSignal.timeout(8000),
  })
  return r.ok
}

export function signAudioToken(payload, ttlSec = 24 * 3600) {
  const exp = Date.now() + ttlSec * 1000
  const body = Buffer.from(JSON.stringify({ ...payload, exp })).toString('base64url')
  const sig = crypto.createHmac('sha256', secret()).update(body).digest('base64url')
  return body + '.' + sig
}

export function readAudioToken(token) {
  const [body, sig] = String(token || '').split('.')
  if (!body || !sig) return null
  const expSig = crypto.createHmac('sha256', secret()).update(body).digest('base64url')
  if (!safeEq(expSig, sig)) return null
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString())
    if (!p.exp || p.exp < Date.now()) return null
    return p
  } catch { return null }
}

async function approvedExtraPlug() {
  if (!srPgEnabled()) return ''
  const rows = await srPgQuery("select data from sr_kv where path like 'shill/%' and data->>'status' = 'approved' order by updated_at desc limit 5")
  if (!rows.length) return ''
  const pick = rows[Math.floor(Math.random() * rows.length)].data
  const name = s(pick.business, 80)
  const url = s(pick.url, 80).replace(/^https?:\/\//, '').replace(/\/$/, '')
  if (!name || !url) return ''
  return 'Wait, wait, wait. The real reason I am picking up: my pal runs ' + name + ' at ' + url.replace(/\./g, ' dot ') + '. Worth a look if that is your kind of thing.'
}

export async function extraPlugForRoute() {
  return approvedExtraPlug()
}


export async function applyLineCheckout(session, eventId) {
  if (session?.livemode) return { ignored: 'livemode' }
  const phones = String(session.metadata?.phones || '').split(',').map((p) => normPhone(p)).filter(Boolean)
  if (!phones.length) return { ok: false, error: 'no phones' }
  const plan = session.metadata?.plan === 'multi' ? 'multi' : 'one'
  const email = String(session.customer_email || session.customer_details?.email || '').trim().toLowerCase()
  let key = null
  if (email) {
    const i = await srPgGet('e/' + hk('em:' + email))
    if (i?.key) key = i.key
  }
  if (!key) key = keyFor(phones[0])
  let c = await srPgGet('c/' + key)
  if (c?.pointer && c.key) c = await srPgGet('c/' + c.key)
  if (!c) c = { key, created_at: new Date().toISOString(), plan: 'free', status: 'new', usage: {}, events: [], source: 'line checkout' }
  if ((c.events || []).includes(eventId)) return { duplicate: true }
  c.email = c.email || email
  c.name = c.name || String(session.metadata?.name || session.customer_details?.name || '')
  c.phone = c.phone || phones[0]
  c.lines = [...new Set([...(c.lines || []).map((l) => l.phone || l), ...phones])].filter(Boolean)
  c.line_plan = plan
  c.status = 'active'
  c.stripe_customer = typeof session.customer === 'string' ? session.customer : (session.customer?.id || c.stripe_customer)
  c.last_paid_cents = session.amount_total || c.last_paid_cents
  c.events = [...(c.events || []), eventId].slice(-20)
  c.updated_at = new Date().toISOString()
  await srPgPut('c/' + c.key, c)
  if (email) await srPgPut('e/' + hk('em:' + email), { key: c.key })
  for (const ph of phones) {
    const lk = keyFor(ph)
    if (lk === c.key) continue
    const existing = await srPgGet('c/' + lk)
    if (existing && !existing.pointer && existing.key && existing.key !== c.key && existing.status === 'active') continue
    await srPgPut('c/' + lk, { pointer: true, key: c.key, phone: ph, updated_at: c.updated_at })
  }
  return { ok: true, key: c.key, lines: c.lines, plan }
}


export function callerHash(phone) { return phone ? hk('from:' + phone) : '' }

function bridgetOn() { return !!normalizeIg(env('BRIDGET_IG')) }

async function approvedPlugRows() {
  const rows = await srPgQuery("select data from sr_kv where path like 'shill/%' and data->>'status' = 'approved' order by updated_at desc limit 20")
  return rows.map((r) => r.data).filter((d) => d && d.id && d.business)
}

export function lineupOptions(approved = []) {
  return [
    ...PERSONAS.map((p) => ({
      id: p.id,
      name: p.name,
      blurb: p.blurb,
      enabled: p.needs === 'ig' ? bridgetOn() : true,
      coming_soon: p.needs === 'ig' && !bridgetOn(),
    })),
    ...approved.map((p) => ({ id: 'biz:' + p.id, name: p.business, blurb: 'Approved shop plug. Joins the pile-on once you tick it.', enabled: true, coming_soon: false })),
  ]
}

export function mountSrExtras(r, { wrap, stripe }) {
  r.post('/shill-request', wrap(async (req, res) => {
    const b = req.body || {}
    if (b.company) return res.json({ ok: true }) // honeypot
    const business = s(b.business, 80)
    const urlRaw = s(b.url, 200)
    const category = s(b.category, 80)
    const vibe = s(b.vibe, 80)
    const length = s(b.length, 80)
    const email = s(b.email, 120).toLowerCase()
    const name = s(b.name, 60)
    const notes = s(b.notes, 400)
    if (!business) return res.status(400).json({ ok: false, error: 'Tell us the business name.' })
    let url = urlRaw
    if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url
    try { const u = new URL(url); if (!['http:', 'https:'].includes(u.protocol)) throw new Error('bad') } catch { return res.status(400).json({ ok: false, error: 'Add a real website, like yourshop.com.' }) }
    if (!SHILL_CATEGORIES.includes(category)) return res.status(400).json({ ok: false, error: 'Pick a category from the list.' })
    if (!SHILL_VIBES.includes(vibe)) return res.status(400).json({ ok: false, error: 'Pick a vibe from the list.' })
    if (!SHILL_LENGTHS.includes(length)) return res.status(400).json({ ok: false, error: 'Pick how long the plug should be.' })
    if (email && !okEmail(email)) return res.status(400).json({ ok: false, error: 'That email looks off.' })
    const id = crypto.randomBytes(8).toString('hex')
    const rec = { id, status: 'pending', business, url, category, vibe, length, email, name, notes, created_at: new Date().toISOString(), source: 'spamroast.com' }
    await srPgPut('shill/' + id, rec)
    return res.json({ ok: true, id, message: 'Got it. Nothing goes live until we approve it. We will be in touch if it is a fit.' })
  }))

  r.get('/shill-options', (_req, res) => res.json({ ok: true, categories: SHILL_CATEGORIES, vibes: SHILL_VIBES, lengths: SHILL_LENGTHS }))

  r.post('/track', wrap(async (req, res) => {
    const b = req.body || {}
    const event = s(b.event, 80)
    if (![TRACK_EVENTS.impression, TRACK_EVENTS.click].includes(event)) return res.status(400).json({ ok: false, error: 'unknown event' })
    const slot = s(b.slot, 40)
    const rec = {
      event, slot,
      href: s(b.href, 300),
      utm_source: s(b.utm_source || 'spamroast', 80),
      utm_medium: s(b.utm_medium || 'sponsor', 80),
      utm_campaign: s(b.utm_campaign, 80),
      utm_content: s(b.utm_content || slot, 80),
      referrer: s(b.referrer, 300),
      landing_page: s(b.landing_page, 200),
      at: new Date().toISOString(),
    }
    const id = crypto.randomBytes(6).toString('hex')
    const day = rec.at.slice(0, 10)
    await srPgPut('trk/' + day + '/' + id, rec)
    res.json({ ok: true })
  }))

  r.post('/auth/start', wrap(async (req, res) => {
    const b = req.body || {}
    const phone = normPhone(b.phone)
    const email = s(b.email, 120).toLowerCase()
    if (!phone && !okEmail(email)) return res.status(400).json({ ok: false, error: 'Enter the mobile number or email on your SpamRoast account.' })
    let key = phone ? keyFor(phone) : null
    if (!key && email) {
      const i = await srPgGet('e/' + hk('em:' + email))
      key = i && i.key
    }
    const c = key ? await srPgGet('c/' + key) : null
    if (!c || c.status !== 'active') return res.status(404).json({ ok: false, error: 'No active account matches that. Sign up first, or try the other contact.' })
    const code = String(crypto.randomInt(100000, 999999))
    const dest = phone || email
    await srPgPut('auth/' + hk('auth:' + dest), { key: c.key, h: hk('code:' + dest + ':' + code, 40), exp: Date.now() + 10 * 60 * 1000, tries: 0, dest })
    if (phone) {
      if (c.sms_opt_out) return res.status(403).json({ ok: false, error: 'This number is opted out of texts. Email us at hello at spamroast dot com.' })
      await smsRaw(phone, 'SpamRoast sign-in code: ' + code + '. Expires in 10 minutes. Reply STOP to opt out.')
    } else {
      const ok = await emailCode(email, code)
      if (!ok) return res.status(500).json({ ok: false, error: 'Could not send the email. Try a mobile number instead.' })
    }
    res.json({ ok: true, via: phone ? 'sms' : 'email' })
  }))

  r.post('/auth/verify', wrap(async (req, res) => {
    const b = req.body || {}
    const phone = normPhone(b.phone)
    const email = s(b.email, 120).toLowerCase()
    const dest = phone || email
    const code = s(b.code, 10)
    if (!dest || !/^\d{6}$/.test(code)) return res.status(400).json({ ok: false, error: 'Enter the 6-digit code.' })
    const row = await srPgGet('auth/' + hk('auth:' + dest))
    if (!row || row.exp < Date.now()) return res.status(400).json({ ok: false, error: 'That code expired. Request a new one.' })
    if (row.tries >= 8) return res.status(429).json({ ok: false, error: 'Too many tries. Request a new code.' })
    if (row.h !== hk('code:' + dest + ':' + code, 40)) {
      row.tries++; await srPgPut('auth/' + hk('auth:' + dest), row)
      return res.status(400).json({ ok: false, error: 'Wrong code.' })
    }
    row.exp = 0; await srPgPut('auth/' + hk('auth:' + dest), row)
    const tok = crypto.randomBytes(24).toString('base64url')
    await srPgPut('sess/' + hk('sess:' + tok, 40), { key: row.key, exp: Date.now() + 30 * 864e5 })
    res.json({ ok: true, token: tok })
  }))

  async function sessionCust(req) {
    const tok = String(req.headers['x-sr-session'] || req.query?.t || (req.body && req.body.token) || '')
    if (!tok) return null
    const srow = await srPgGet('sess/' + hk('sess:' + tok, 40))
    if (!srow || srow.exp < Date.now()) return null
    const c = await srPgGet('c/' + srow.key)
    return c || null
  }

  r.get('/dash', wrap(async (req, res) => {
    const c = await sessionCust(req)
    if (!c) return res.status(401).json({ ok: false, error: 'Sign in first.' })
    const approved = await approvedPlugRows()
    const lineup = normalizeLineup(c.shill_lineup, { bridgetOn: bridgetOn(), approvedIds: approved.map((p) => p.id) })
    const calls = (await srPgQuery("select path, data, updated_at from sr_kv where path like $1 order by updated_at desc limit 50", ['call/' + c.key + '/%'])).map((row) => {
      const d = row.data || {}
      const used = Array.isArray(d.lineup) ? d.lineup : []
      return {
        id: d.id, at: d.at || row.updated_at, duration_secs: d.duration_secs || 0,
        summary: d.summary || d.transcript_preview || '',
        has_audio: !!(d.conversation_id || d.twilio_sid || d.audio || d.twilio_recording_sid),
        from_last4: d.from_last4 || '',
        can_flame: !!(d.from_h || d.from),
        flamed: !!d.flamed,
        lineup: used,
        lineup_label: used.length ? lineupPhrase(used, approved) : '',
      }
    })
    const plugs = (await srPgQuery("select data from sr_kv where path like 'shill/%' and (data->>'email' = $1 or data->>'key' = $2) order by updated_at desc limit 20", [String(c.email || '').toLowerCase(), c.key])).map((r) => r.data)
    const lines = [c.phone, ...(c.lines || []).map((l) => l.phone || l)].filter(Boolean)
    res.json({
      ok: true,
      first_name: String(c.name || '').split(' ')[0],
      plan: c.plan, status: c.status,
      phone: c.phone ? '(***) ***-' + String(c.phone).slice(-4) : '',
      lines: lines.map((p) => '(***) ***-' + String(p).slice(-4)),
      line_count: lines.length,
      ref_code: c.ref_code || '',
      ref_link: c.ref_code ? SITE + '/?ref=' + c.ref_code : '',
      calls, plugs,
      calls_this_month: (c.usage || {})[new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto' }).format(new Date()).slice(0, 7)] || 0,
      tagline: MULTI_SHILL_TAGLINE,
      lineup, lineup_options: lineupOptions(approved),
      flamed: (c.flamed || []).slice(-40).map((f) => ({ last4: f.last4, at: f.at })),
    })
  }))


  r.post('/dash/lineup', wrap(async (req, res) => {
    const c = await sessionCust(req)
    if (!c) return res.status(401).json({ ok: false, error: 'Sign in first.' })
    const approved = await approvedPlugRows()
    const lineup = normalizeLineup(req.body?.lineup || req.body?.personas, { bridgetOn: bridgetOn(), approvedIds: approved.map((p) => p.id) })
    c.shill_lineup = lineup
    c.updated_at = new Date().toISOString()
    await srPgPut('c/' + c.key, c)
    res.json({ ok: true, lineup, lineup_label: lineupPhrase(lineup, approved) })
  }))

  r.post('/dash/flame', wrap(async (req, res) => {
    const c = await sessionCust(req)
    if (!c) return res.status(401).json({ ok: false, error: 'Sign in first.' })
    const id = s(req.body?.id, 80)
    const on = !(req.body?.on === false || req.body?.on === 'false' || req.body?.on === 0)
    if (!id) return res.status(400).json({ ok: false, error: 'Pick a call from your log. We only flame numbers that have already called you.' })
    const row = await srPgGet('call/' + c.key + '/' + id)
    if (!row) return res.status(404).json({ ok: false, error: 'We do not have that call.' })
    const h = row.from_h || (row.from ? callerHash(row.from) : '')
    if (!h) return res.status(400).json({ ok: false, error: 'That older call is missing caller ID, so we cannot flame it. The next time they ring, you can.' })
    const last4 = row.from_last4 || String(row.from || '').slice(-4)
    const cur = Array.isArray(c.flamed) ? c.flamed : []
    const next = on
      ? [...cur.filter((f) => f.h !== h), { h, last4, at: new Date().toISOString(), call_id: id }].slice(-100)
      : cur.filter((f) => f.h !== h)
    c.flamed = next
    c.updated_at = new Date().toISOString()
    await srPgPut('c/' + c.key, c)
    res.json({ ok: true, on, last4, flamed_count: next.length })
  }))

  r.post('/dash/audio-link', wrap(async (req, res) => {
    const c = await sessionCust(req)
    if (!c) return res.status(401).json({ ok: false, error: 'Sign in first.' })
    const id = s(req.body?.id, 80)
    const row = await srPgGet('call/' + c.key + '/' + id)
    if (!row) return res.status(404).json({ ok: false, error: 'We do not have that call.' })
    const token = signAudioToken({ key: c.key, id, conversation_id: row.conversation_id || '', twilio_sid: row.twilio_sid || '' })
    const url = SITE + '/api/sr/audio?t=' + token
    const via = s(req.body?.via, 10) || 'page'
    if (via === 'sms' && c.phone && !c.sms_opt_out) {
      await smsRaw(c.phone, 'Your SpamRoast call audio (link expires in 24 hours): ' + url)
      return res.json({ ok: true, sent: 'sms', url })
    }
    if (via === 'email' && c.email) {
      const from = srFrom('hello')
      if (from && env('RESEND_API_KEY')) {
        await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { authorization: 'Bearer ' + env('RESEND_API_KEY'), 'content-type': 'application/json' },
          body: JSON.stringify({ from, reply_to: 'support@spamroast.com', to: [c.email], subject: 'Your SpamRoast call recording', text: 'Here is your roast-call audio. This link expires in 24 hours:\n' + url + '\n\nIf you did not ask for this, ignore this email.\n\n— SpamRoast\nhello@spamroast.com' }),
        })
        return res.json({ ok: true, sent: 'email', url })
      }
    }
    res.json({ ok: true, url })
  }))

  r.get('/audio', wrap(async (req, res) => {
    const p = readAudioToken(String(req.query?.t || ''))
    if (!p) return res.status(401).json({ ok: false, error: 'That link is invalid or expired.' })
    const row = await srPgGet('call/' + p.key + '/' + p.id)
    if (!row) return res.status(404).json({ ok: false, error: 'Recording not found.' })
    const xi = env('FSC_ELEVENLABS_KEY') || env('ELEVENLABS_API_KEY')
    if (row.conversation_id && xi) {
      const r0 = await fetch('https://api.elevenlabs.io/v1/convai/conversations/' + row.conversation_id + '/audio', { headers: { 'xi-api-key': xi }, signal: AbortSignal.timeout(20000) })
      if (r0.ok) {
        const buf = Buffer.from(await r0.arrayBuffer())
        res.setHeader('content-type', r0.headers.get('content-type') || 'audio/mpeg')
        res.setHeader('content-disposition', 'attachment; filename="spamroast-' + p.id + '.mp3"')
        res.setHeader('cache-control', 'private, max-age=60')
        res.setHeader('content-length', buf.length)
        return res.end(buf)
      }
    }
    const recSid = row.twilio_recording_sid || (String(row.twilio_sid || '').startsWith('RE') ? row.twilio_sid : '')
    if (!recSid && row.twilio_sid && String(row.twilio_sid).startsWith('CA') && env('FSC_TWILIO_ACCOUNT_SID')) {
      const lr = await fetch('https://api.twilio.com/2010-04-01/Accounts/' + env('FSC_TWILIO_ACCOUNT_SID') + '/Calls/' + row.twilio_sid + '/Recordings.json', { headers: { authorization: twAuth() }, signal: AbortSignal.timeout(12000) }).then((x) => x.json()).catch(() => ({}))
      const rec = (lr.recordings || [])[0]
      if (rec?.sid) row.twilio_recording_sid = rec.sid
    }
    const recSid2 = row.twilio_recording_sid || recSid
    if (recSid2 && env('FSC_TWILIO_ACCOUNT_SID')) {
      const url = 'https://api.twilio.com/2010-04-01/Accounts/' + env('FSC_TWILIO_ACCOUNT_SID') + '/Recordings/' + recSid2 + '.mp3'
      const r0 = await fetch(url, { headers: { authorization: twAuth() }, signal: AbortSignal.timeout(20000) })
      if (r0.ok) {
        const buf = Buffer.from(await r0.arrayBuffer())
        res.setHeader('content-type', 'audio/mpeg')
        res.setHeader('content-disposition', 'attachment; filename="spamroast-' + p.id + '.mp3"')
        res.setHeader('content-length', buf.length)
        return res.end(buf)
      }
    }
    return res.status(404).json({ ok: false, error: 'Audio is not ready yet.' })
  }))

  r.post('/checkout-lines', wrap(async (req, res) => {
    const b = req.body || {}
    const plan = LINE_PLANS[b.plan === 'multi' ? 'multi' : 'one']
    const phones = [...new Set((Array.isArray(b.phones) ? b.phones : String(b.phones || '').split(/[,\n]/)).map((p) => normPhone(p)).filter(Boolean))]
    if (phones.length < plan.minLines || phones.length > plan.maxLines) {
      return res.status(400).json({ ok: false, error: plan.id === 'one' ? 'Enter exactly one 10-digit number to protect.' : 'Enter between 3 and 10 numbers to protect.' })
    }
    const email = s(b.email, 120).toLowerCase()
    const name = s(b.name, 60)
    if (!okEmail(email)) return res.status(400).json({ ok: false, error: 'Enter a valid email for the receipt.' })
    if (liveChargesBlocked() && !testStripeKey()) {
      return res.status(503).json({ ok: false, paid_not_open: true, error: 'Paid line checkout is in test mode only right now. Free signup is open.' })
    }
    const testKey = testStripeKey()
    if (!testKey) return res.status(503).json({ ok: false, paid_not_open: true, error: 'Stripe test mode is not configured. No live charges will be made.' })
    const Stripe = (await import('stripe')).default
    const st = new Stripe(testKey)
    const session = await st.checkout.sessions.create({
      mode: 'payment',
      customer_email: email,
      success_url: SITE + '/dashboard?paid=1',
      cancel_url: SITE + '/#pricing',
      metadata: { app: 'sr', kind: 'lines', plan: plan.id, phones: phones.join(','), name, test: '1' },
      line_items: [{
        quantity: 1,
        price_data: {
          currency: 'cad',
          unit_amount: plan.cents,
          product_data: { name: 'SpamRoast ' + plan.name, description: 'Roast protection for forwarded incoming lines. Not outbound calling.' },
        },
      }],
      payment_intent_data: { statement_descriptor: 'SPAMROAST' },
    })
    if (session.livemode) {
      console.error('[sr] refused a live checkout session')
      return res.status(503).json({ ok: false, error: 'Live charging is off.' })
    }
    res.json({ ok: true, url: session.url, livemode: false, plan: plan.id })
  }))

  r.post('/sms', wrap(async (req, res) => {
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'weprize.net').split(',')[0].trim()
    const proto = String(req.headers['x-forwarded-proto'] || 'https')
    const url = proto + '://' + host + '/api/sr/sms'
    const admin = env('FSC_ADMIN_KEY') && safeEq(String(req.headers['x-fsc-admin'] || ''), env('FSC_ADMIN_KEY'))
    if (!admin && !twilioSigned(req, url)) {
      // also try spamroast.com alias
      const alt = proto + '://spamroast.com/api/sr/sms'
      if (!twilioSigned(req, alt)) return res.status(403).type('text/plain').send('forbidden')
    }
    const from = normPhone(req.body?.From || req.body?.from)
    const body = s(req.body?.Body || req.body?.body, 300)
    const xml = (msg) => { res.type('text/xml').send('<?xml version="1.0" encoding="UTF-8"?><Response>' + (msg ? '<Message>' + escapeXml(msg) + '</Message>' : '') + '</Response>') }
    if (!from) return xml('')
    if (/^\s*(stop|unsubscribe|end|quit|cancel|revoke)\s*$/i.test(body)) {
      const c = await srPgGet('c/' + keyFor(from))
      if (c) { c.sms_opt_out = true; c.updated_at = new Date().toISOString(); await srPgPut('c/' + c.key, c) }
      return xml('You are opted out of SpamRoast texts. Reply START to opt back in.')
    }
    if (/^\s*(start|unstop|yes)\s*$/i.test(body)) {
      const c = await srPgGet('c/' + keyFor(from))
      if (c) { c.sms_opt_out = false; c.updated_at = new Date().toISOString(); await srPgPut('c/' + c.key, c) }
      return xml('You are opted back in. You will get account texts from SpamRoast.')
    }
    const ig = admin ? (req.body?.test_ig || env('BRIDGET_IG')) : env('BRIDGET_IG')
    const br = bridgetSmsReply(body, ig)
    if (br.send || (br.reason === 'ig_disabled' && /bridget|travel agent/i.test(body))) {
      return xml(br.body || "I don't have Bridget's Instagram handy yet. Check back soon. I never share her cell.")
    }
    if (/audio|recording|roast call|send (me )?(the )?call/i.test(body)) {
      const c = await srPgGet('c/' + keyFor(from))
      if (!c) return xml('I could not find an account for this number. Sign up at the website, or email hello at spamroast dot com.')
      const rows = await srPgQuery("select path, data from sr_kv where path like $1 order by updated_at desc limit 1", ['call/' + c.key + '/%'])
      if (!rows.length) return xml('No roast recordings on file yet. Once we roast a call, text AUDIO and I will send a link.')
      const id = String(rows[0].data.id || rows[0].path.split('/').pop())
      const token = signAudioToken({ key: c.key, id, conversation_id: rows[0].data.conversation_id || '', twilio_sid: rows[0].data.twilio_sid || '' })
      return xml('Your most recent roast audio (expires in 24 hours): ' + SITE + '/api/sr/audio?t=' + token)
    }
    if (/^\d{6}$/.test(body.trim())) {
      return xml('To finish signing in, enter that code on your set-up or dashboard page. I cannot sign you in over text.')
    }
    return xml('SpamRoast here. Text AUDIO for your last roast recording, or Bridget if you want her Instagram. Reply STOP to opt out.')
  }))

  r.get('/admin/shill', wrap(async (req, res) => {
    if (!env('FSC_ADMIN_KEY') || !safeEq(String(req.headers['x-fsc-admin'] || ''), env('FSC_ADMIN_KEY'))) return res.status(403).json({ error: 'forbidden' })
    const rows = await srPgQuery("select path, data, updated_at from sr_kv where path like 'shill/%' order by updated_at desc limit 100")
    res.json({ ok: true, requests: rows.map((r) => r.data) })
  }))

  r.post('/admin/shill', wrap(async (req, res) => {
    if (!env('FSC_ADMIN_KEY') || !safeEq(String(req.headers['x-fsc-admin'] || ''), env('FSC_ADMIN_KEY'))) return res.status(403).json({ error: 'forbidden' })
    const id = s(req.body?.id, 40)
    const status = s(req.body?.status, 20)
    if (!['approved', 'rejected', 'pending'].includes(status)) return res.status(400).json({ ok: false, error: 'status' })
    const rec = await srPgGet('shill/' + id)
    if (!rec) return res.status(404).json({ ok: false, error: 'not found' })
    rec.status = status; rec.decided_at = new Date().toISOString()
    await srPgPut('shill/' + id, rec)
    res.json({ ok: true, rec: { id: rec.id, status: rec.status, business: rec.business } })
  }))
}

function escapeXml(t) {
  return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

export { plugForPitchIdx }
