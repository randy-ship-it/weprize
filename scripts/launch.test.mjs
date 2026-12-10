import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanAttr, postback, paidCheckoutOpen, EVENT_NAMES } from '../server/launch.js'

test('cleanAttr keeps only the six tracking keys and strips junk', () => {
  const a = cleanAttr({ src: 'frontdoorplus', pid: 'p<1>', cid: 'c1', utm_source: 'x y', evil: 'z', email: 'a@b.c' })
  assert.deepEqual(Object.keys(a).sort(), ['cid', 'pid', 'src', 'utm_source'])
  assert.equal(a.pid, 'p1')
})
test('paid checkout is off unless WEPRIZE_PAID_CHECKOUT=1', () => {
  assert.equal(paidCheckoutOpen({}), false)
  assert.equal(paidCheckoutOpen({ WEPRIZE_PAID_CHECKOUT: '0' }), false)
  assert.equal(paidCheckoutOpen({ WEPRIZE_PAID_CHECKOUT: '1' }), true)
})
test('postback is off with no URL and ignores non-postback events and non-partner traffic', async () => {
  delete process.env.PARTNER_POSTBACK_URL
  assert.equal((await postback('signup', { pid: 'p' })).reason, 'off')
  process.env.PARTNER_POSTBACK_URL = 'http://127.0.0.1:9/never'
  assert.equal((await postback('page_view', { pid: 'p' })).reason, 'event_not_postback')
  assert.equal((await postback('signup', {})).reason, 'not_partner_traffic')
  delete process.env.PARTNER_POSTBACK_URL
})
test('all nine events are known', () => {
  for (const e of ['page_view','free_entry_start','free_entry_submit','signup','contest_entry','paid_tier_waitlist','paid_checkout_click','survey_opt_in','business_lead']) assert.ok(EVENT_NAMES.has(e))
})
