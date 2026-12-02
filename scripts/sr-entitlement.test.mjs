import assert from 'node:assert/strict'
import test from 'node:test'
import { blobGetFailure, contactKey, decideSrCall, markSmartFromCheckout, sha256hex, SR_PLANS, srPaidCheckoutOpen, tokenFromReq } from '../server/spamroast.js'

function customer(overrides = {}) {
  return {
    key: 'cust-key',
    plan: 'free',
    status: 'active',
    usage: {},
    daily: {},
    contacts: [],
    events: [],
    ...overrides,
  }
}

test('free caller under the cap is screened and attributed to the forwarding number plan', () => {
  const d = decideSrCall(customer(), '+14165550100', new Date('2026-11-07T16:00:00Z'))
  assert.equal(d.action, 'screen')
  assert.equal(d.reason, 'sr_free')
  assert.equal(d.pro, false)
  assert.equal(d.maxSecs, SR_PLANS.free.maxSecs)
})

test('monthly cap stops the roast without dropping the customer', () => {
  const now = new Date('2026-11-07T16:00:00Z')
  const d = decideSrCall(customer({ plan: 'smart', usage: { '2026-11': 25 } }), '+14165550100', now)
  assert.equal(d.action, 'say')
  assert.equal(d.reason, 'sr_cap')
})

test('a hashed contact on Smart gets the message-taker, an unknown caller does not', () => {
  const from = '+14165550199'
  const key = 'cust-key'
  const listed = contactKey(key, sha256hex(from))
  const known = decideSrCall(customer({ plan: 'smart', contacts: [listed] }), from, new Date('2026-11-07T16:00:00Z'))
  const unknown = decideSrCall(customer({ plan: 'smart', contacts: [listed] }), '+14165550100', new Date('2026-11-07T16:00:00Z'))
  assert.equal(known.pro, true)
  assert.equal(known.reason, 'sr_smart_contact')
  assert.equal(unknown.pro, false)
  assert.equal(unknown.reason, 'sr_smart')
})

test('an inactive forwarding number is not screened', () => {
  const d = decideSrCall(customer({ status: 'canceled' }), '+14165550100', new Date('2026-11-07T16:00:00Z'))
  assert.equal(d.reason, 'sr_inactive')
  assert.equal(d.action, 'say')
})

test('checkout completion marks Smart active once and ignores a replay', () => {
  const c = customer({ plan: 'free', status: 'new' })
  const session = { customer: 'cus_test', subscription: 'sub_test', livemode: false, amount_total: 999, mode: 'subscription' }
  const first = markSmartFromCheckout(c, session, 'evt_1')
  assert.equal(first.duplicate, false)
  assert.equal(c.plan, 'smart')
  assert.equal(c.status, 'active')
  assert.equal(c.stripe_sub, 'sub_test')
  const second = markSmartFromCheckout(c, session, 'evt_1')
  assert.equal(second.duplicate, true)
  assert.equal(c.events.filter((id) => id === 'evt_1').length, 1)
})


test('blob get: 404 is a miss, 429 and other errors are not treated as missing', () => {
  assert.equal(blobGetFailure({ name: 'BlobNotFoundError', message: 'The requested blob does not exist' }), 'not_found')
  assert.equal(blobGetFailure({ status: 404, message: '404' }), 'not_found')
  assert.equal(blobGetFailure({ name: 'BlobServiceRateLimited', message: 'Vercel Blob: Failed to fetch blob: 429 Too Many Requests' }), 'rate_limited')
  assert.equal(blobGetFailure(new Error('Vercel Blob: Failed to fetch blob: 429 Too Many Requests')), 'rate_limited')
  assert.equal(blobGetFailure(new Error('fetch failed')), 'error')
})

test('tokenFromReq reads k from query or the raw URL', () => {
  assert.equal(tokenFromReq({ query: { k: 'abc' } }), 'abc')
  assert.equal(tokenFromReq({ query: { k: ['abc', 'other'] } }), 'abc')
  assert.equal(tokenFromReq({ url: '/api/sr/me?k=fromurl' }), 'fromurl')
  assert.equal(tokenFromReq({ query: {}, url: '/api/sr/me' }), '')
})

test('paid checkout flag is off unless SR_PAID_CHECKOUT=1', () => {
  const prev = process.env.SR_PAID_CHECKOUT
  delete process.env.SR_PAID_CHECKOUT
  assert.equal(srPaidCheckoutOpen(), false)
  process.env.SR_PAID_CHECKOUT = '1'
  assert.equal(srPaidCheckoutOpen(), true)
  process.env.SR_PAID_CHECKOUT = '0'
  assert.equal(srPaidCheckoutOpen(), false)
  if (prev === undefined) delete process.env.SR_PAID_CHECKOUT
  else process.env.SR_PAID_CHECKOUT = prev
})

import { srPgEnabled, srPgPath } from '../server/sr-pg.js'

test('sr pg paths cover customer indexes plus shill, calls, auth, and tracking', () => {
  assert.equal(srPgPath('c/abc'), true)
  assert.equal(srPgPath('k/tokhash'), true)
  assert.equal(srPgPath('e/emhash'), true)
  assert.equal(srPgPath('r/fea1ce75'), true)
  assert.equal(srPgPath('shill/abc'), true)
  assert.equal(srPgPath('call/key/sid'), true)
  assert.equal(srPgPath('auth/h'), true)
  assert.equal(srPgPath('sess/h'), true)
  assert.equal(srPgPath('trk/2026-12-01/ab'), true)
  assert.equal(srPgPath('pend/sid'), true)
  assert.equal(srPgPath('t/team'), false)
  assert.equal(srPgPath('payouts'), false)
  assert.equal(srPgPath('ss/session'), false)
  assert.equal(srPgPath(''), false)
})

test('sr pg is off when DATABASE_URL is missing', () => {
  const prev = process.env.DATABASE_URL
  delete process.env.DATABASE_URL
  assert.equal(srPgEnabled(), false)
  if (prev !== undefined) process.env.DATABASE_URL = prev
})
