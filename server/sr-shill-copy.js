/**
 * Shill-mode copy for the inbound roast bot: cat derails, legal plugs, SMS replies.
 * Rated R is fine. No slurs, hate, or personal attacks. No gambling or winnings promises.
 * Bridget: never share a cell number. Instagram only when BRIDGET_IG is set.
 */

export const CAT_TANGENTS = [
  "Hold on, I just found my cat in the dryer again. She was in there 'improving my credit score.' I don't know what that means and I'm a little scared to ask. Does your script cover a cat who thinks she's Equifax?",
  "Sorry, I was mid-purchase on MEOW coin. It's a cryptocurrency backed entirely by judgmental staring. It's down ninety percent and the whitepaper is a hairball. You in, or are you more of a dog-coin person?",
  "Can this wait? Professor Mittens, PhD, is defending her thesis on why boxes are better than heaven, and I'm her only citation. The committee is four other cats.",
  "I should disclose I don't own this couch. Eleven cats do. I'm a tenant. They've got a union and a tiny gavel and my rent is tuna.",
  "Whiskers has been rejecting men since 2019. I introduced her to a very nice guy and she peed in his shoe as a policy statement. The policy is still in effect.",
  "Quick tax question, hypothetically: can I claim the cat as a dependent? He eats better than I do, contributes nothing, and stares at me like I'm the IRS.",
  "Speaking of warranties, my cat just voided hers by coughing up a hairball on the only clean shirt I owned. That's a manufacturer's defect of the soul.",
  "Solar? Cute. My cat already runs a solar nap farm on the windowsill. The rate is one blink per hour and she is not taking new customers.",
  "Oh, sorry, that was the cat knocking the phone off the counter. It's her sport. She's going for gold in the destruction Olympics and I am just the equipment manager.",
  "Do you hear that? I think there are cats in the walls. I don't remember adopting that many. Or maybe I did. I'm not in charge anymore.",
]

export const WEPRIZE_PLUG = "Wait, wait, wait. The real reason I'm picking up: you should know about WePrize dot net. It's a free site that gathers free contests in one place so you spend less time hunting around. I can't promise you'll win a thing. It just cuts the effort. WePrize dot net. W-E-prize."

export const SPAMROAST_PLUG = "Wait, wait, wait. The real reason I'm picking up: if you're tired of talking to people like me, send the next one to SpamRoast dot com and our bot will keep them busy instead. SpamRoast dot com. It's a little unhinged. In a good way."

export const BRIDGET_PLUG = "Wait, wait, wait. The real reason I'm picking up: I have to tell you about my friend Bridget. Best travel agent I've ever met, and I mean that like a friend, not a sales call. If you want to find her, text this number and I'll share her Instagram. I don't give out her cell."

export const BRIDGET_NUMBER_ASK = "I don't hand out her number, that's her business. Text this same line and I'll send her Instagram if I've got it."

export const PLUGS = [
  { id: 'weprize', text: WEPRIZE_PLUG },
  { id: 'spamroast', text: SPAMROAST_PLUG },
  { id: 'bridget', text: BRIDGET_PLUG },
]

/** pitch_idx is 1-based, often 1-8 from the Twilio function. Cycle the three plugs. */
export function plugForPitchIdx(idx) {
  const n = Number(idx)
  const i = Number.isFinite(n) && n >= 1 ? Math.floor(n - 1) : 0
  return PLUGS[((i % PLUGS.length) + PLUGS.length) % PLUGS.length]
}

export function tangentForIdx(idx) {
  const n = Number(idx)
  const i = Number.isFinite(n) && n >= 1 ? Math.floor(n - 1) : 0
  return CAT_TANGENTS[((i % CAT_TANGENTS.length) + CAT_TANGENTS.length) % CAT_TANGENTS.length]
}

/** Legal WePrize one-liner used on the site and in emails. No prize or gambling promises. */
export const WEPRIZE_LEGAL_BLURB = 'WePrize.net gathers free contests in one place so you spend less time hunting. No promise you will win anything. Free to look around.'

/**
 * Inbound SMS reply for the 5302 line.
 * Returns { body, send } or { send:false, reason }.
 * Disabled until BRIDGET_IG is a non-empty handle or instagram URL.
 * Never includes a phone number.
 */
export function bridgetSmsReply(body, igRaw) {
  const text = String(body || '').trim()
  if (!/bridget|travel agent|instagram|insta|\big\b/i.test(text)) return { send: false, reason: 'not_bridget' }
  const ig = normalizeIg(igRaw)
  if (!ig) return { send: false, reason: 'ig_disabled', body: "I don't have Bridget's Instagram handy yet. Check back soon. I never share her cell." }
  return { send: true, body: "Here's Bridget's Instagram, as promised: " + ig + " — I don't share her cell. If that's the wrong handle we'll fix it." }
}

export function normalizeIg(raw) {
  const s = String(raw || '').trim()
  if (!s || /^changeme|todo|placeholder|null|undefined$/i.test(s)) return ''
  if (/^https?:\/\/(www\.)?instagram\.com\/[A-Za-z0-9._]+\/?$/i.test(s)) return s.replace(/\/$/, '')
  if (/^@[A-Za-z0-9._]{2,30}$/.test(s)) return 'https://instagram.com/' + s.slice(1)
  if (/^[A-Za-z0-9._]{2,30}$/.test(s)) return 'https://instagram.com/' + s
  return ''
}

export const LINE_PLANS = {
  one: { id: 'one', name: 'One line', cents: 399, minLines: 1, maxLines: 1, blurb: 'Roast protection for one forwarded number. One-off. Not an outbound calling product.' },
  multi: { id: 'multi', name: '3 to 10 lines', cents: 999, minLines: 3, maxLines: 10, blurb: 'Roast protection for three to ten forwarded numbers. One-off. Not an outbound calling product.' },
}

export const SHILL_CATEGORIES = ['Restaurant or cafe', 'Shop or retail', 'Travel', 'Health or clinic', 'Home services', 'Software or app', 'Entertainment', 'Something weirder']
export const SHILL_VIBES = ['Best-friend gossip', 'Dry and sarcastic', 'Game-show host', 'Conspiracy-board energy', 'Unhinged but sweet']
export const SHILL_LENGTHS = ['A quick wink (one sentence)', 'A short story (two or three sentences)', 'A whole bit (keep them a minute)']

export const TRACK_EVENTS = {
  impression: 'placement_impression',
  click: 'placement_click',
}

/** Birch-congruent UTMs: utm_source, utm_medium, utm_campaign, utm_content, plus landing and referrer. */
export function sponsorHref(url, slot, campaign) {
  const u = new URL(url, 'https://spamroast.com')
  u.searchParams.set('utm_source', 'spamroast')
  u.searchParams.set('utm_medium', 'sponsor')
  u.searchParams.set('utm_campaign', campaign || slot)
  u.searchParams.set('utm_content', slot)
  return u.toString()
}

export const DEFAULT_LINEUP = ['cat', 'weprize']

export const PERSONAS = [
  { id: 'cat', name: 'Cat-joke derail', blurb: 'Credit-score cat in the dryer, MEOW coin, Professor Mittens. The chaos engine.' },
  { id: 'weprize', name: 'WePrize hype', blurb: 'Free contests in one place. No win promises. Legal and loud.' },
  { id: 'spamroast', name: 'SpamRoast plug', blurb: 'Shamelessly plugs this very bot mid-roast.' },
  { id: 'bridget', name: 'Bridget', blurb: 'Best travel agent I ever met — like a friend, not a sales call.', needs: 'ig' },
]

export const MULTI_SHILL_TAGLINE = 'Someone really grinding your gears? Multi-shill.'

/** Keep unique allowed ids, default to cat + WePrize, cap at 8. Bridget only when IG is live. */
export function normalizeLineup(ids, { bridgetOn = false, approvedIds = [] } = {}) {
  const allow = new Set(['cat', 'weprize', 'spamroast', ...approvedIds.map((id) => 'biz:' + String(id))])
  if (bridgetOn) allow.add('bridget')
  const out = []
  for (const raw of Array.isArray(ids) ? ids : String(ids || '').split(',')) {
    const id = String(raw || '').trim().slice(0, 40)
    if (!allow.has(id) || out.includes(id)) continue
    out.push(id)
  }
  return out.length ? out.slice(0, 8) : DEFAULT_LINEUP.slice()
}

export function personaLabel(id, approved = []) {
  const base = PERSONAS.find((p) => p.id === id)
  if (base) return base.name
  if (String(id).startsWith('biz:')) {
    const hit = approved.find((p) => ('biz:' + p.id) === id)
    return hit ? hit.business : 'Approved plug'
  }
  return id
}

export function lineupPhrase(ids, approved = []) {
  return (ids || []).map((id) => personaLabel(id, approved)).join(' → ')
}

/** Cycle unique personas; with 2+ items the next one is never the same as the last. */
export function nextPersona(ids, index) {
  const list = ids && ids.length ? ids : DEFAULT_LINEUP
  return list[((Number(index) || 0) % list.length + list.length) % list.length]
}
