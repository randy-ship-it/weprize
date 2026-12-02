import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CAT_TANGENTS, PLUGS, WEPRIZE_PLUG, SPAMROAST_PLUG, BRIDGET_PLUG, BRIDGET_NUMBER_ASK,
  plugForPitchIdx, tangentForIdx, bridgetSmsReply, normalizeIg, LINE_PLANS,
  TRACK_EVENTS, sponsorHref, WEPRIZE_LEGAL_BLURB,
  DEFAULT_LINEUP, normalizeLineup, personaLabel, lineupPhrase, nextPersona, PERSONAS, MULTI_SHILL_TAGLINE,
} from '../server/sr-shill-copy.js'
import { signAudioToken, readAudioToken, testStripeKey, liveChargesBlocked, applyLineCheckout } from '../server/sr-extra.js'

test('ten cat tangents, no slurs, no owner name, no Bridget cell', () => {
  assert.equal(CAT_TANGENTS.length, 10)
  const all = CAT_TANGENTS.join('\n')
  assert.equal(/nigg|faggot|retard|cunt|tranny/i.test(all), false)
  assert.equal(/randy|gilling|416.?419.?4553/i.test(all), false)
})

test('pitch_idx 1-8 cycles WePrize, SpamRoast, Bridget', () => {
  assert.equal(plugForPitchIdx(1).id, 'weprize')
  assert.equal(plugForPitchIdx(2).id, 'spamroast')
  assert.equal(plugForPitchIdx(3).id, 'bridget')
  assert.equal(plugForPitchIdx(8).id, 'spamroast')
  assert.match(WEPRIZE_PLUG, /WePrize dot net/i)
  const legal = WEPRIZE_PLUG + ' ' + WEPRIZE_LEGAL_BLURB
  assert.equal(/guaranteed|jackpot|win a prize|you'll definitely win/i.test(legal), false)
  assert.match(legal, /no promise you will win/i)
  assert.match(SPAMROAST_PLUG, /SpamRoast dot com/i)
  assert.match(BRIDGET_PLUG, /text this number/i)
  assert.match(BRIDGET_NUMBER_ASK, /don't hand out her number|text this same line/i)
  assert.equal(/416.?419.?4553/.test(BRIDGET_PLUG + BRIDGET_NUMBER_ASK), false)
})

test('tangent pool wraps safely', () => {
  assert.equal(tangentForIdx(1), CAT_TANGENTS[0])
  assert.equal(tangentForIdx(11), CAT_TANGENTS[0])
  assert.equal(tangentForIdx(0), CAT_TANGENTS[0])
})

test('Bridget SMS is disabled without a real handle and never includes a cell', () => {
  const off = bridgetSmsReply('can I get Bridget’s instagram?', '')
  assert.equal(off.send, false)
  assert.equal(off.reason, 'ig_disabled')
  assert.match(off.body, /never share her cell/i)
  const no = bridgetSmsReply('hello', 'bridget.travels')
  assert.equal(no.send, false)
  const on = bridgetSmsReply('tell me about Bridget the travel agent', 'bridget.travels')
  assert.equal(on.send, true)
  assert.match(on.body, /instagram.com\/bridget.travels/)
  assert.equal(/416|cell \+/.test(on.body), false)
  assert.equal(normalizeIg('changeme'), '')
  assert.equal(normalizeIg('@ok.handle'), 'https://instagram.com/ok.handle')
})

test('signed audio tokens expire and reject tampers', () => {
  process.env.FSC_HOOK_SECRET = process.env.FSC_HOOK_SECRET || 'test-secret'
  const t = signAudioToken({ key: 'abc', id: 'CA1' }, 60)
  const p = readAudioToken(t)
  assert.equal(p.key, 'abc')
  assert.equal(p.id, 'CA1')
  assert.equal(readAudioToken(t + 'x'), null)
  const dead = signAudioToken({ key: 'abc', id: 'CA1' }, -1)
  assert.equal(readAudioToken(dead), null)
})

test('line plans are one-off forwarded-line prices, not outbound calling', () => {
  assert.equal(LINE_PLANS.one.cents, 399)
  assert.equal(LINE_PLANS.one.maxLines, 1)
  assert.equal(LINE_PLANS.multi.cents, 999)
  assert.equal(LINE_PLANS.multi.minLines, 3)
  assert.equal(LINE_PLANS.multi.maxLines, 10)
  assert.match(LINE_PLANS.one.blurb, /not an outbound/i)
})

test('test Stripe key is only accepted when it is sk_test, and live charges stay blocked', () => {
  const prevT = process.env.STRIPE_TEST_SECRET_KEY
  const prevL = process.env.STRIPE_SECRET_KEY
  const prevP = process.env.SR_PAID_CHECKOUT
  process.env.STRIPE_TEST_SECRET_KEY = 'sk_live_should_not_count'
  process.env.STRIPE_SECRET_KEY = 'sk_live_abc'
  delete process.env.SR_PAID_CHECKOUT
  assert.equal(testStripeKey(), null)
  assert.equal(liveChargesBlocked(), true)
  process.env.STRIPE_TEST_SECRET_KEY = 'sk_test_abc'
  assert.equal(testStripeKey(), 'sk_test_abc')
  if (prevT === undefined) delete process.env.STRIPE_TEST_SECRET_KEY
  else process.env.STRIPE_TEST_SECRET_KEY = prevT
  if (prevL === undefined) delete process.env.STRIPE_SECRET_KEY
  else process.env.STRIPE_SECRET_KEY = prevL
  if (prevP === undefined) delete process.env.SR_PAID_CHECKOUT
  else process.env.SR_PAID_CHECKOUT = prevP
})

test('live line checkout webhook is ignored', async () => {
  const r = await applyLineCheckout({ livemode: true, metadata: { kind: 'lines', phones: '+14165550100', plan: 'one' } }, 'evt_x')
  assert.equal(r.ignored, 'livemode')
})

test('sponsor UTMs match the Birch-congruent scheme', () => {
  const href = sponsorHref('https://weprize.net', 'lead_weprize', 'lead_sponsor')
  const u = new URL(href)
  assert.equal(u.searchParams.get('utm_source'), 'spamroast')
  assert.equal(u.searchParams.get('utm_medium'), 'sponsor')
  assert.equal(u.searchParams.get('utm_campaign'), 'lead_sponsor')
  assert.equal(u.searchParams.get('utm_content'), 'lead_weprize')
  assert.equal(TRACK_EVENTS.impression, 'placement_impression')
  assert.equal(TRACK_EVENTS.click, 'placement_click')
})


test('default lineup is cat derail plus WePrize', () => {
  assert.deepEqual(DEFAULT_LINEUP, ['cat', 'weprize'])
  assert.deepEqual(normalizeLineup([]), ['cat', 'weprize'])
  assert.deepEqual(normalizeLineup(null), ['cat', 'weprize'])
})

test('lineup drops Bridget until IG is on, keeps approved biz plugs, and dedupes', () => {
  const got = normalizeLineup(['cat', 'bridget', 'weprize', 'cat', 'spamroast', 'biz:abc'], { bridgetOn: false, approvedIds: ['abc'] })
  assert.deepEqual(got, ['cat', 'weprize', 'spamroast', 'biz:abc'])
  const on = normalizeLineup(['bridget', 'cat'], { bridgetOn: true })
  assert.deepEqual(on, ['bridget', 'cat'])
  assert.equal(personaLabel('weprize'), 'WePrize hype')
  assert.equal(lineupPhrase(['cat', 'weprize', 'spamroast']), 'Cat-joke derail → WePrize hype → SpamRoast plug')
})

test('rotation never repeats the same persona twice in a row when 2+ are selected', () => {
  const ids = ['cat', 'weprize', 'spamroast']
  const seq = [0, 1, 2, 3, 4].map((i) => nextPersona(ids, i))
  assert.deepEqual(seq, ['cat', 'weprize', 'spamroast', 'cat', 'weprize'])
  for (let i = 1; i < seq.length; i++) assert.notEqual(seq[i], seq[i - 1])
})

test('Multi-shill tagline is the grinding-your-gears line, and personas have no slurs', () => {
  assert.match(MULTI_SHILL_TAGLINE, /grinding your gears/i)
  assert.match(MULTI_SHILL_TAGLINE, /Multi-shill/)
  const all = PERSONAS.map((p) => p.name + ' ' + p.blurb).join(' ')
  assert.equal(/nigg|faggot|retard|cunt|tranny/i.test(all), false)
})
