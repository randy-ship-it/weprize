import test from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import { validateInquiry, normalizeWebsite, opsRecipient, createPartnerInquiriesRouter } from '../server/partner-inquiries.js'

const good = { org_name: 'Hope Harbour', contact_name: 'Sam Lee', email: 'sam@hopeharbour.org', website: 'hopeharbour.org', org_type: 'addiction_gambling_support', message: 'We run a helpline and would like to be listed.', consent: true }

test('validateInquiry accepts a complete inquiry and normalizes the website', () => {
  const v = validateInquiry(good)
  assert.ok(v.ok)
  assert.equal(v.value.website, 'https://hopeharbour.org/')
})

test('validateInquiry rejects bad email, type, missing consent', () => {
  const v = validateInquiry({ ...good, email: 'nope', org_type: 'x', consent: false })
  assert.ok(!v.ok)
  assert.ok(v.errors.email && v.errors.org_type && v.errors.consent)
  assert.equal(normalizeWebsite('javascript:alert(1)'), null)
})

test('ops recipient never resolves to an owner address', () => {
  assert.equal(opsRecipient({ RESEND_FROM: 'WePrize <orders@weprize.net>' }), 'orders@weprize.net')
  assert.equal(opsRecipient({ PARTNER_NOTIFY_EMAIL: 'randy@silverbirchgrowth.com', RESEND_FROM: 'WePrize <orders@weprize.net>' }), null)
})

test('POST /partners: stores, honeypot is silent, rate limit kicks in', async () => {
  const saved = []
  const store = { createPartnerInquiry: async (r) => saved.push(r), countPartnerInquiriesSince: async () => 0 }
  const app = express()
  app.use(express.json())
  app.use('/api', createPartnerInquiriesRouter({ getStore: async () => store }))
  const srv = app.listen(0)
  const base = `http://127.0.0.1:${srv.address().port}/api/partners`
  const post = (b, ip) => fetch(base, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip }, body: JSON.stringify(b) })
  try {
    let r = await post(good, '10.0.0.1')
    assert.equal(r.status, 201)
    assert.equal(saved.length, 1)
    r = await post({ ...good, hp: 'bot' }, '10.0.0.2')
    assert.equal(r.status, 201)
    assert.equal(saved.length, 1)
    r = await post({ ...good, email: 'bad' }, '10.0.0.3')
    assert.equal(r.status, 400)
    for (let i = 0; i < 5; i++) await post(good, '10.0.0.9')
    r = await post(good, '10.0.0.9')
    assert.equal(r.status, 429)
  } finally {
    srv.close()
  }
})
