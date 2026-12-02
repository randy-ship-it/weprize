import test from 'node:test'
import assert from 'node:assert/strict'
import { PLANS, buildCheckoutParams, renewalTerms, resolveAnnualPrice, isPaidPlan } from '../server/plans.js'
import { inferPack } from '../server/packs.js'

test('both paid plans are yearly CAD with clean monthly equivalents', () => {
  assert.equal(PLANS.once.amountCents / 12, 800)
  assert.equal(PLANS.year_round.amountCents / 12, 1600)
  assert.ok(isPaidPlan('once') && isPaidPlan('year_round') && !isPaidPlan('triple'))
})

test('checkout params: subscription, promo codes, session_id success, renewal terms, no tax unless asked', () => {
  const p = buildCheckoutParams({ pack: 'year_round', priceId: 'price_x', ref: 'abc123', email: 'a@b.co', automaticTax: false })
  assert.equal(p.mode, 'subscription')
  assert.equal(p.allow_promotion_codes, true)
  assert.ok(p.success_url.includes('session_id={CHECKOUT_SESSION_ID}'))
  assert.equal(p.client_reference_id, 'abc123')
  assert.equal(p.customer_email, 'a@b.co')
  assert.equal(p.automatic_tax, undefined)
  assert.equal(p.payment_method_types, undefined)
  assert.equal(p.subscription_data.metadata.pack, 'year_round')
  assert.match(p.custom_text.submit.message, /Renews automatically every year/)
  assert.ok(renewalTerms(PLANS.once).length < 1200)
  assert.deepEqual(buildCheckoutParams({ pack: 'once', priceId: 'p', automaticTax: true }).automatic_tax, { enabled: true })
})

test('resolveAnnualPrice creates a yearly price once, reuses by lookup_key', async () => {
  delete process.env.STRIPE_PRICE_ONCE_ANNUAL
  const calls = { create: [], list: 0, prod: 0 }
  const stripe = {
    prices: {
      list: async () => { calls.list++; return { data: [] } },
      create: async (a) => { calls.create.push(a); return { id: 'price_new' } },
    },
    products: { retrieve: async () => { throw new Error('nope') }, create: async () => { calls.prod++; return {} } },
  }
  assert.equal(await resolveAnnualPrice(stripe, 'once'), 'price_new')
  assert.equal(await resolveAnnualPrice(stripe, 'once'), 'price_new')
  assert.equal(calls.create.length, 1)
  assert.deepEqual(calls.create[0].recurring, { interval: 'year' })
  assert.equal(calls.create[0].unit_amount, 9600)
  assert.equal(calls.create[0].currency, 'cad')
  assert.equal(calls.prod, 1)
})

test('inferPack knows annual amounts', () => {
  assert.equal(inferPack({ amount_total: 19200 }), 'year_round')
  assert.equal(inferPack({ amount_total: 9600 }), 'once')
  assert.equal(inferPack({ metadata: { pack: 'once' }, amount_total: 4800 }), 'once')
})
