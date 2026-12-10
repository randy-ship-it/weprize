/**
 * WePrize Express — SPA (dist/) + Stripe webhook + orders + identity + assist queue.
 * Bind 0.0.0.0:PORT (default 5000) for local/Node hosts.
 * On Vercel: exported as default for serverless /api (see api/index.js).
 */
import express from 'express'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import Stripe from 'stripe'
import { getStore } from './db.js'
import { normalizeIdentity, publicIdentity } from './identity.js'
import { inferPack, isPack, PACKS } from './packs.js'
import { buildCheckoutParams, isPaidPlan, resolveAnnualPrice } from './plans.js'
import { publicJob, publicOrder, humanNeedsYou } from './public.js'
import { resendConfigured, sendOrderReadyEmail } from './nudge.js'
import { seedMeta } from './contests.js'
import { createQrRouter } from './qr/routes.js'
import { createFscRouter } from './fsc.js'
import { createPrankRouter, screenerGate } from './prank.js'
import { createSpamRoastRouter, isSrEvent, setSpendGate } from './spamroast.js'
import { creditAttributionFromSession } from './qr/ledger.js'
import { createConsumersPartnersRouter } from './qr/consumers-partners.js'
import { createPartnerInquiriesRouter } from './partner-inquiries.js'
import {
  ALLOWED_SOURCES,
  WAITLIST_CONSENT_TEXT,
  newSessionHash,
  normalizeConsentEmail,
  waitlistConsentVersion,
} from './audience-consent.js'
import { isCustomerActionReason, isStoreOutage } from './fulfillment.js'
import { createLaunchRouter, paidCheckoutOpen, recordEvent, cleanAttr } from './launch.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '..')
const dist = join(root, 'dist')
const PORT = Number(process.env.PORT) || 5000

const stripeSecret = process.env.STRIPE_SECRET_KEY || ''
const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || ''
const stripe = stripeSecret ? new Stripe(stripeSecret) : null

const app = express()
const fscRouter = createFscRouter({ stripe })
const srRouter = createSpamRoastRouter({ stripe })
setSpendGate(screenerGate)
app.set('trust proxy', 1)

/** Stripe webhook needs raw body BEFORE json parser. */
app.post('/api/stripe/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  try {
    let event
    if (stripe && webhookSecret) {
      const sig = req.headers['stripe-signature']
      event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret)
    } else if (process.env.ALLOW_UNSIGNED_WEBHOOK === '1') {
      event = typeof req.body === 'string' || Buffer.isBuffer(req.body)
        ? JSON.parse(req.body.toString('utf8'))
        : req.body
      console.warn('[webhook] ALLOW_UNSIGNED_WEBHOOK=1 — unsigned event accepted (dev only)')
    } else {
      return res.status(503).json({
        error: 'stripe_webhook_not_configured',
        hint: 'Set STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET',
      })
    }

    // SpamRoast (spamroast.com) subscriptions: Blob-backed, never touch the contest-order store.
    if (isSrEvent(event)) {
      await srRouter.handleStripeEvent(event)
      return res.json({ received: true, app: 'sr' })
    }

    // FunSpamCover events are handled separately (and never touch the contest-order store).
    if (event.data?.object?.metadata?.app === 'fsc') {
      await fscRouter.handleStripeEvent(event)
      return res.json({ received: true })
    }

    const store = await getStore()
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object
      await fulfillCheckoutSession(store, session)
      const m = session.metadata || {}
      void recordEvent('paid', { src: m.wp_src, pid: m.wp_pid, cid: m.wp_cid }, { pack: m.pack }, '/api/stripe/webhook')
    } else if (event.type === 'invoice.paid') {
      await handleInvoicePaid(store, event.data.object)
    } else if (event.type === 'invoice.payment_failed') {
      const inv = event.data.object
      // Stripe Smart Retries + dunning emails run from the Dashboard; we only record it. No new fulfillment.
      console.warn('[billing] invoice.payment_failed', { invoice: inv.id, attempt: inv.attempt_count, next: inv.next_payment_attempt })
    } else if (event.type === 'customer.subscription.updated' || event.type === 'customer.subscription.deleted') {
      const sub = event.data.object
      if (sub?.metadata?.billing === 'annual') {
        console.log(`[billing] ${event.type}`, { subscription: sub.id, status: sub.status, cancel_at_period_end: sub.cancel_at_period_end })
      }
    }

    res.json({ received: true })
  } catch (err) {
    if (isStoreOutage(err)) {
      console.error('[webhook] store unavailable')
      return res.status(503).json({ error: 'store_unavailable' })
    }
    console.error('[webhook]', err?.message || err)
    res.status(400).json({ error: 'webhook_error', message: 'failed' })
  }
})

app.use(express.json({ limit: '1mb' }))
app.use('/api/fsc/prank', createPrankRouter({ recordCost: (sid, dur, usd) => fscRouter.recordExternalCost(sid, dur, usd) }))
app.use('/api/fsc', fscRouter)
app.use('/api/sr', srRouter)

app.use('/api/qr', createQrRouter({ getStore, stripe }))
app.use('/api', createLaunchRouter())
app.use('/api', createPartnerInquiriesRouter({ getStore }))
app.use('/api', createConsumersPartnersRouter({ getStore }))

app.get('/api/health', async (_req, res) => {
  try {
    const store = await getStore()
    const h = await store.health()
    res.json({
      ok: true,
      service: 'weprize',
      store: h,
      stripe: Boolean(stripe),
      webhook: Boolean(webhookSecret),
      resend: resendConfigured(),
      seed: seedMeta(),
      time: new Date().toISOString(),
    })
  } catch (err) {
    if (isStoreOutage(err)) {
      console.error('[health] store unavailable')
      return res.status(503).json({ ok: false, error: 'store_unavailable' })
    }
    console.error('[health]', err?.message || err)
    res.status(500).json({ ok: false, error: 'health_failed' })
  }
})



/** CASL waitlist / pricing email consent → Neon audience_consents (no invented sends). */
app.post('/api/audience/consent', async (req, res) => {
  try {
    const email = normalizeConsentEmail(req.body?.email)
    if (!email) {
      return res.status(400).json({ error: 'invalid_email', message: 'Enter a valid email.' })
    }
    if (req.body?.consent !== true) {
      return res.status(400).json({
        error: 'consent_required',
        message: 'You must agree to receive WePrize emails.',
        consent_text: WAITLIST_CONSENT_TEXT,
      })
    }
    const rawSource = String(req.body?.source || 'waitlist').toLowerCase()
    const source = ALLOWED_SOURCES.has(rawSource) ? rawSource : 'waitlist'
    const planInterest = req.body?.plan_interest
      ? String(req.body.plan_interest).slice(0, 64)
      : null
    const store = await getStore()
    if (typeof store.recordAudienceConsent !== 'function') {
      return res.status(503).json({ error: 'consent_store_unavailable' })
    }
    const result = await store.recordAudienceConsent({
      email,
      source,
      planInterest,
      consentVersion: waitlistConsentVersion(),
      sessionHash: newSessionHash(email),
    })
    const evAttr = req.body?.attr
    if (!result.existing) void recordEvent('signup', evAttr, { source }, '/api/audience/consent', req)
    if (planInterest === 'founding_member_waitlist' || planInterest === 'all_in_waitlist') void recordEvent('paid_tier_waitlist', evAttr, {}, '/pricing', req)
    res.json({
      ok: true,
      existing: Boolean(result.existing),
      email: result.email,
      source: result.source,
      consent_version: waitlistConsentVersion(),
    })
  } catch (err) {
    if (err?.code === 'consent_store_unavailable' || err?.message === 'consent_store_unavailable') {
      return res.status(503).json({
        error: 'consent_store_unavailable',
        message: 'Email list is temporarily unavailable. Try again soon.',
      })
    }
    console.error('[audience/consent]', err?.message || err)
    res.status(500).json({ error: 'consent_failed', message: err?.message || 'failed' })
  }
})

app.get('/api/audience/consent-text', (_req, res) => {
  res.json({
    consent_text: WAITLIST_CONSENT_TEXT,
    consent_version: waitlistConsentVersion(),
  })
})


const REF_RE = /^[a-zA-Z0-9]{6,8}$/
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/

/**
 * Create a Stripe Checkout Session for an ANNUAL auto-renewing plan.
 * Body: { pack: 'once' (All in), ref?: string, email?: string }
 * Returns: { url }
 */
app.post('/api/checkout', async (req, res) => {
  try {
    // Paid checkout is OFF unless WEPRIZE_PAID_CHECKOUT=1 (launch flag, default off). Does not cancel anyone who already paid.
    if (!paidCheckoutOpen()) {
      return res.status(503).json({
        error: 'paid_not_open',
        message: 'Paid plans are not open right now. Nothing was charged.',
      })
    }
    if (!stripe) {
      return res.status(503).json({
        error: 'checkout_unavailable',
        message: 'Checkout is temporarily unavailable. Try again shortly.',
      })
    }
    const pack = String(req.body?.pack || '').trim()
    if (!isPack(pack)) {
      return res.status(400).json({
        error: 'invalid_pack',
        message: 'pack must be once (All in)',
      })
    }
    if (!isPaidPlan(pack)) {
      return res.status(400).json({ error: 'plan_retired', message: 'That plan is no longer sold. Pick All in.' })
    }
    const priceId = await resolveAnnualPrice(stripe, pack)
    const rawRef = typeof req.body?.ref === 'string' ? req.body.ref.trim() : ''
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
    const sessionParams = buildCheckoutParams({
      pack,
      priceId,
      ref: REF_RE.test(rawRef) ? rawRef.slice(0, 8) : '',
      email: EMAIL_RE.test(rawEmail) ? rawEmail : '',
      // Only when Stripe Tax is configured and registrations are verified: STRIPE_AUTOMATIC_TAX=1
      automaticTax: process.env.STRIPE_AUTOMATIC_TAX === '1',
    })
    const attr = cleanAttr(req.body?.attr)
    for (const k of ['src', 'pid', 'cid']) if (attr[k]) sessionParams.metadata[`wp_${k}`] = attr[k]
    const session = await stripe.checkout.sessions.create(sessionParams)
    if (!session?.url) {
      return res.status(502).json({
        error: 'checkout_no_url',
        message: 'Checkout session missing URL.',
      })
    }
    res.json({ url: session.url })
  } catch (err) {
    console.error('[checkout]', err?.message || err)
    res.status(500).json({
      error: 'checkout_failed',
      message: 'Could not start checkout. Nothing was charged.',
    })
  }
})

/**
 * Customer portal (cancel / update card / invoices) for a subscriber.
 * Body: { session_id } from the Checkout success URL. Needs the Customer Portal enabled in the Stripe Dashboard.
 */
app.post('/api/billing-portal', async (req, res) => {
  try {
    if (!stripe) return res.status(503).json({ error: 'billing_unavailable' })
    const sessionId = String(req.body?.session_id || '').trim()
    if (!/^cs_(live|test)_[A-Za-z0-9]+$/.test(sessionId)) {
      return res.status(400).json({ error: 'invalid_session' })
    }
    const session = await stripe.checkout.sessions.retrieve(sessionId)
    const customer = typeof session.customer === 'string' ? session.customer : session.customer?.id
    if (!customer || session.metadata?.billing !== 'annual') {
      return res.status(404).json({ error: 'no_subscription' })
    }
    const portal = await stripe.billingPortal.sessions.create({
      customer,
      return_url: 'https://weprize.net/pricing',
    })
    res.json({ url: portal.url })
  } catch (err) {
    console.error('[billing-portal]', err?.message || err)
    res.status(500).json({ error: 'billing_portal_failed', message: 'Could not open billing. Email us and we will cancel for you.' })
  }
})

app.get('/api/orders/by-session/:sessionId', async (req, res) => {
  try {
    const store = await getStore()
    const sessionId = req.params.sessionId
    let order = await store.getOrderBySession(sessionId)

    if (!order && stripe && sessionId) {
      try {
        const session = await stripe.checkout.sessions.retrieve(sessionId)
        if (session && (session.payment_status === 'paid' || session.status === 'complete')) {
          order = await fulfillCheckoutSession(store, session)
        }
      } catch (err) {
        console.warn('[by-session] stripe retrieve', err?.message || err)
      }
    }

    if (!order) return res.status(404).json({ error: 'order_not_found' })
    const identities = await store.listIdentities(order.id)
    const jobs = await store.listJobs(order.id)
    res.json({ order: publicOrder(order, identities, jobs) })
  } catch (err) {
    console.error('[by-session]', err)
    res.status(500).json({ error: 'server_error' })
  }
})


/** Simple in-memory rate limit for recover-by-email (per IP). */
const recoverHits = new Map()
function recoverRateLimited(ip) {
  const key = String(ip || 'unknown')
  const now = Date.now()
  let bucket = recoverHits.get(key)
  if (!bucket || now - bucket.start > 60_000) {
    bucket = { start: now, count: 0 }
  }
  bucket.count += 1
  recoverHits.set(key, bucket)
  // prune occasionally
  if (recoverHits.size > 5000) {
    for (const [k, v] of recoverHits) {
      if (now - v.start > 120_000) recoverHits.delete(k)
    }
  }
  return bucket.count > 10 // max 10 / minute / IP
}

/**
 * Recover latest paid order token by exact checkout email.
 * GET ?email= or POST {email}. Exact match only; 404 if none (no email enumeration hints beyond that).
 */
async function handleRecoverByEmail(req, res) {
  try {
    const ip = req.ip || req.headers['x-forwarded-for'] || req.socket?.remoteAddress
    if (recoverRateLimited(ip)) {
      return res.status(429).json({ error: 'rate_limited', message: 'Too many recovery attempts. Try again in a minute.' })
    }
    const raw =
      (req.method === 'GET' ? req.query?.email : req.body?.email) || ''
    const email = String(raw).trim().toLowerCase()
    if (!email.includes('@') || email.length < 5) {
      return res.status(400).json({ error: 'email_required' })
    }
    const store = await getStore()
    if (typeof store.getLatestPaidOrderByEmail !== 'function') {
      return res.status(501).json({ error: 'recover_not_supported' })
    }
    const order = await store.getLatestPaidOrderByEmail(email)
    if (!order) return res.status(404).json({ error: 'order_not_found' })
    const identities = await store.listIdentities(order.id)
    const jobs = await store.listJobs(order.id)
    res.json({ order: publicOrder(order, identities, jobs) })
  } catch (err) {
    console.error('[recover-by-email]', err)
    res.status(500).json({ error: 'server_error' })
  }
}

app.get('/api/orders/recover-by-email', handleRecoverByEmail)
app.post('/api/orders/recover-by-email', handleRecoverByEmail)

app.get('/api/orders/:token', async (req, res) => {
  try {
    const store = await getStore()
    const order = await store.getOrderByToken(req.params.token)
    if (!order) return res.status(404).json({ error: 'order_not_found' })
    const identities = await store.listIdentities(order.id)
    const jobs = await store.listJobs(order.id)
    res.json({ order: publicOrder(order, identities, jobs) })
  } catch (err) {
    console.error('[order]', err)
    res.status(500).json({ error: 'server_error' })
  }
})

app.post('/api/orders/:token/identity', async (req, res) => {
  try {
    const store = await getStore()
    const order = await store.getOrderByToken(req.params.token)
    if (!order) return res.status(404).json({ error: 'order_not_found' })

    const normalized = normalizeIdentity(req.body || {})
    const identity = await store.addIdentity(order.id, normalized)
    const seeded = await store.seedJobsForIdentity(order, identity)
    const identities = await store.listIdentities(order.id)
    const jobs = await store.listJobs(order.id)

    res.status(201).json({
      identity: publicIdentity(identity),
      seeded_jobs: seeded.length,
      order: publicOrder(order, identities, jobs),
    })
  } catch (err) {
    const status = err.status || 500
    if (status >= 500) console.error('[identity]', err)
    res.status(status).json({
      error: err.code || 'identity_error',
      message: err.message,
      missing: err.missing,
    })
  }
})

app.get('/api/orders/:token/jobs', async (req, res) => {
  try {
    const store = await getStore()
    const order = await store.getOrderByToken(req.params.token)
    if (!order) return res.status(404).json({ error: 'order_not_found' })
    const jobs = await store.listJobs(order.id)
    res.json({
      token: order.token,
      jobs: jobs.map((j) => ({
        ...publicJob(j),
        what_to_do:
          j.status === 'needs_you' || j.status === 'confirm_sent' || j.status === 'failed'
            ? humanNeedsYou(j.needs_you_reason)
            : null,
      })),
      counts: publicOrder(order, [], jobs).job_counts,
    })
  } catch (err) {
    console.error('[jobs]', err)
    res.status(500).json({ error: 'server_error' })
  }
})

/** Customer marks OTP/confirm done — moves needs_you / confirm_sent → confirmed. */
app.post('/api/orders/:token/jobs/:jobId/ack', async (req, res) => {
  try {
    const store = await getStore()
    const order = await store.getOrderByToken(req.params.token)
    if (!order) return res.status(404).json({ error: 'order_not_found' })
    const job = await store.getJob(req.params.jobId)
    if (!job || job.order_id !== order.id) return res.status(404).json({ error: 'job_not_found' })
    if (!isCustomerActionReason(job.needs_you_reason)) {
      return res.status(409).json({
        error: 'not_submitted',
        message: 'This contest has not been submitted to the brand site, so there is no step to confirm.',
      })
    }
    if (job.status !== 'needs_you' && job.status !== 'confirm_sent') {
      return res.status(400).json({ error: 'job_not_ackable', status: job.status })
    }
    const updated = await store.updateJob(job.id, {
      status: 'confirmed',
      needs_you_reason: null,
    })
    res.json({ job: publicJob(updated) })
  } catch (err) {
    console.error('[ack]', err)
    res.status(500).json({ error: 'server_error' })
  }
})

/** Dev-only: create a paid order without Stripe (never enable in prod without care). */
app.post('/api/dev/demo-order', async (req, res) => {
  if (process.env.ALLOW_DEMO_ORDER !== '1') {
    return res.status(404).json({ error: 'not_found' })
  }
  try {
    const pack = req.body?.pack || 'once'
    const store = await getStore()
    const order = await store.createDemoOrder(pack)
    const identities = await store.listIdentities(order.id)
    const jobs = await store.listJobs(order.id)
    res.status(201).json({ order: publicOrder(order, identities, jobs) })
  } catch (err) {
    console.error('[demo-order]', err)
    res.status(500).json({ error: 'server_error' })
  }
})

/** Soft product cap: max paid purchases per buyer email (anti ROI/farm). Soft warn only — do not invent payment infra. */
const MAX_PURCHASES_PER_EMAIL = 10

async function fulfillCheckoutSession(store, session) {
  // Trailer SKU — no assist order; mark trailer on placement
  if (session.metadata?.weprize_product === 'b2b_trailer') {
    await creditAttributionFromSession(store, session, null)
    return null
  }

  const email =
    session.customer_details?.email ||
    session.customer_email ||
    session.metadata?.email ||
    'unknown@weprize.local'
  const pack =
    session.metadata?.pack === 'sticker_50' ? 'sticker_50' : inferPack(session)
  const paymentLink =
    typeof session.payment_link === 'string'
      ? session.payment_link
      : session.payment_link?.id || session.metadata?.payment_link || null

  const clientReferenceId =
    typeof session.client_reference_id === 'string' && session.client_reference_id.trim()
      ? session.client_reference_id.trim().slice(0, 64)
      : session.metadata?.weprize_ref || session.metadata?.ref || null

  const emailNorm = String(email).toLowerCase()

  // sticker_50: capture sticker order + attribution only (skip assist order seed)
  if (pack === 'sticker_50') {
    await creditAttributionFromSession(store, session, {
      id: null,
      pack,
      amount_cents: session.amount_total ?? null,
      currency: session.currency || 'cad',
    })
    return null
  }

  // Soft check stub: log when buyer is at/over personal-use cap. TODO: optional soft-block / support flag.
  try {
    if (typeof store.countPaidOrdersByEmail === 'function') {
      const priorCount = await store.countPaidOrdersByEmail(emailNorm)
      if (priorCount >= MAX_PURCHASES_PER_EMAIL) {
        console.warn(
          `[caps] buyer email at/over max ${MAX_PURCHASES_PER_EMAIL} paid purchases (prior=${priorCount}) — personal use only, not a business entry factory`,
          { email: emailNorm, pack, sessionId: session.id },
        )
      }
    }
  } catch (err) {
    console.warn('[caps] countPaidOrdersByEmail failed (non-fatal)', err?.message || err)
  }

  const prior = session.id ? await store.getOrderBySession(session.id) : null
  const order = await store.upsertPaidOrderFromStripe({
    sessionId: session.id,
    paymentLink,
    pack,
    email: emailNorm,
    amountCents: session.amount_total ?? null,
    currency: session.currency || 'cad',
    clientReferenceId: clientReferenceId ? String(clientReferenceId) : null,
  })

  // Credit host (+ B2B split) on ANY attributed purchase — rate from DB
  try {
    await creditAttributionFromSession(store, session, order)
  } catch (err) {
    console.error('[fulfill] qr credit', err?.message || err)
  }

  // First-time fulfill only: email /order/{token} when Resend is configured
  if (!prior && order?.token && resendConfigured()) {
    const packLabel = PACKS[pack]?.label || pack
    try {
      const result = await sendOrderReadyEmail({
        to: emailNorm,
        orderToken: order.token,
        packLabel,
      })
      if (!result.sent) {
        console.warn('[fulfill] order-ready email skipped', result.reason)
      }
    } catch (err) {
      console.warn('[fulfill] order-ready email error', err?.message || err)
    }
  }

  return order
}

/**
 * Annual renewal: a paid invoice with billing_reason=subscription_cycle opens a fresh order (new sweep) for the same buyer.
 * The first invoice (subscription_create) is already fulfilled by checkout.session.completed.
 */
async function handleInvoicePaid(store, invoice) {
  if (invoice.billing_reason !== 'subscription_cycle') return null
  const subId =
    (typeof invoice.subscription === 'string' ? invoice.subscription : invoice.subscription?.id) ||
    invoice.parent?.subscription_details?.subscription ||
    null
  let meta = invoice.subscription_details?.metadata || invoice.parent?.subscription_details?.metadata || {}
  if (!meta.pack && subId && stripe) {
    try {
      meta = (await stripe.subscriptions.retrieve(subId)).metadata || {}
    } catch (err) {
      console.warn('[billing] subscription retrieve failed', err?.message || err)
    }
  }
  if (meta.billing !== 'annual' || !isPaidPlan(meta.pack)) return null
  const email = String(invoice.customer_email || '').toLowerCase()
  if (!email) {
    console.warn('[billing] renewal invoice without customer email', invoice.id)
    return null
  }
  const prior = await store.getOrderBySession(`renewal_${invoice.id}`)
  const order = await store.upsertPaidOrderFromStripe({
    sessionId: `renewal_${invoice.id}`,
    paymentLink: null,
    pack: meta.pack,
    email,
    amountCents: invoice.amount_paid ?? null,
    currency: invoice.currency || 'cad',
    clientReferenceId: null,
  })
  if (!prior && order?.token && resendConfigured()) {
    try {
      await sendOrderReadyEmail({ to: email, orderToken: order.token, packLabel: PACKS[meta.pack]?.label || meta.pack })
    } catch (err) {
      console.warn('[billing] renewal email error', err?.message || err)
    }
  }
  return order
}

// —— Static SPA (long-running Node only; Vercel serves Vite dist + /api separately) ——
if (!process.env.VERCEL) {
  if (existsSync(dist)) {
    app.use(express.static(dist, { index: false, maxAge: '1h' }))
    app.get(/^\/(?!api\/).*/, (_req, res) => {
      res.sendFile(join(dist, 'index.html'))
    })
  } else {
    app.get('/', (_req, res) => {
      res.status(503).send('dist/ missing — run npm run build')
    })
  }
}

app.use((err, _req, res, _next) => {
  console.error('[express]', err)
  res.status(500).json({ error: 'server_error' })
})

export default app

if (!process.env.VERCEL) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[weprize] listening on 0.0.0.0:${PORT} (SPA+API)`)
  })
}
