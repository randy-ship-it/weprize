#!/usr/bin/env node
/**
 * Build src/data/spinPool.json for the homepage "Spin a pack" simulator.
 *
 * Input: the private contest tracker CSV (not committed; contains entrant PII).
 *   node scripts/build-spin-data.mjs /path/to/tracker.csv
 * Output: src/data/spinPool.json (committed). Only contest-level, public data is
 * kept: a cleaned prize label, prize value (CAD), estimated number of prizes,
 * estimated entrants, and a category. No entrant names, emails or notes.
 *
 * Odds model (documented on the page as "estimated"):
 *   - Pool = distinct contests our bots actually entered (status entered*),
 *     with a stated prize value > 0.
 *   - Prizes per contest = parsed from "1 of N", "N prizes", "N winners", "Nx" (cap 200), else 1.
 *   - Entrants per contest are NOT published by brands, so we use a conservative
 *     (deliberately high) estimate by prize value tier — see ENTRANT_TIERS.
 *   - Win chance per entry p = min(prizes / entrants, 0.5).
 *   - Pack = K distinct contests drawn uniformly from the pool; each entry wins
 *     independently with chance p. EV = K/M * sum(p*v).
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const src = process.argv[2] || '/workspace/contests/tracker.csv'
const out = path.join(here, '..', 'src', 'data', 'spinPool.json')

// Entries per pack. Basis: our bots entered ~110 distinct free contests per month
// (Sep–Nov 2026 tracker), i.e. ~25 per weekly round.
export const PACKS = [
  { id: 'once', name: 'Once', price: '$9', entries: 25, note: 'one round · ~25 contests' },
  { id: 'triple', name: 'Triple', price: '$15', entries: 75, note: 'three rounds · ~75 contests' },
  { id: 'year_round', name: 'Year-round', price: '$19.99/mo', entries: 110, note: 'one month · ~110 contests' },
]

const ENTRANT_TIERS = [
  [250, 5000],
  [1000, 15000],
  [5000, 40000],
  [20000, 100000],
  [Infinity, 300000],
]

function parseCsv(text) {
  const rows = []
  let row = [], cell = '', q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++ } else q = false }
      else cell += c
    } else if (c === '"') q = true
    else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = '' }
    else if (c !== '\r') cell += c
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  const [head, ...body] = rows
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] || '').trim()])))
}

const BANNED = /\b(scale|mike|michael|etchells|glen|randy|gilling|sbg|silver ?birch|birch|weprize)\b/i
const HW = /\b(spas?|wellness|fitness|gym|yoga|pilates|vitamins?|supplements?|protein|health\w*|skin ?care|sleep|mattress|massage|retreat|peloton|jamieson|bikes?|ski|skiing|golf|tennis|running|hydration|electrolit|biosteel|nutrition|smoothie|blender|matcha|lululemon|garmin|fitbit|whoop|oura|athletic|treadmill|sauna)\b/i

function category(t) {
  if (HW.test(t)) return 'wellness'
  if (/\b(trip|flight|vacation|getaway|stay|night|resort|cruise|hotel|weekend)\b/i.test(t)) return 'trip'
  if (/\b(car|truck|vehicle|suv|gmc|toyota|honda|ford|jeep)\b/i.test(t)) return 'car'
  if (/\b(cash|\$|gift ?card|gc|visa)\b/i.test(t)) return 'cash'
  if (/\b(ticket|pass|concert|game|nhl|nba|show)\b/i.test(t)) return 'tickets'
  return 'gear'
}

function cleanLabel(s) {
  return s
    .replace(/\([^)]*\)?/g, ' ')
    .replace(/~\$?[\d,.]+k?\+?/gi, ' ')
    .replace(/\bid\d+\b/gi, ' ')
    .replace(/\b(woobox|IG|FB|NEW|bloc\w*)\b/g, ' ')
    .replace(/\s+[—|–-]\s+.*$/, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/[\s,;:·-]+$/, '')
    .trim()
}

function prizesFrom(t) {
  const pats = [/1 of (\d{1,4})/i, /(\d{1,4})\s+(?:prizes|winners)/i, /\b(\d{1,3})\s?[x×]\s/i]
  for (const p of pats) {
    const m = t.match(p)
    if (m) return Math.min(200, Math.max(1, Number(m[1])))
  }
  return 1
}

function valueFrom(v) {
  const m = v.replace(/,/g, '').match(/\d+(?:\.\d+)?/)
  return m ? Number(m[0]) : 0
}

const rows = parseCsv(fs.readFileSync(src, 'utf8'))
const seen = new Set()
const pool = []
for (const r of rows) {
  const st = (r['Status'] || '').toLowerCase()
  if (!st.startsWith('entered')) continue
  const v = valueFrom(r['Prize Value CAD'] || '')
  if (!(v >= 10) || v > 150000) continue
  const key = cleanLabel(r['Contest Name'] || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 36)
  if (!key || seen.has(key)) continue
  seen.add(key)
  let label = cleanLabel(r['Prize'] || '')
  if (label.length < 6 || /\bprizes?$/i.test(label)) label = cleanLabel(r['Contest Name'] || '')
  if (!label || BANNED.test(label) || BANNED.test(r['Contest Name'] || '')) continue
  if (label.length > 46) label = label.slice(0, 44).replace(/\s+\S*$/, '') + '…'
  const text = `${r['Contest Name']} ${r['Prize']}`
  const n = prizesFrom(`${r['Prize']} ${r['Odds Notes']} ${r['Contest Name']}`)
  const entrants = ENTRANT_TIERS.find(([max]) => v < max)[1]
  const p = Math.min(0.5, n / entrants)
  pool.push({ l: label, v: Math.round(v), n, e: entrants, p: Number(p.toPrecision(3)), c: category(text) })
}

// Monte Carlo summary per pack (seeded) so the page can show stable headline numbers.
let seed = 20261130
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296)
const sumPV = pool.reduce((a, x) => a + x.p * x.v, 0)
const packs = PACKS.map((pk) => {
  const K = Math.min(pk.entries, pool.length)
  const trials = 200000
  let any = 0, big = 0
  const idx = pool.map((_, i) => i)
  for (let t = 0; t < trials; t++) {
    let won = 0
    for (let j = 0; j < K; j++) {
      const r = j + Math.floor(rand() * (idx.length - j))
      ;[idx[j], idx[r]] = [idx[r], idx[j]]
      const c = pool[idx[j]]
      if (rand() < c.p) won += c.v
    }
    if (won > 0) any++
    if (won >= 1000) big++
  }
  return { ...pk, entries: K, ev: Number(((K / pool.length) * sumPV).toFixed(2)), pAny: Number((any / trials).toFixed(4)), pBig: Number((big / trials).toFixed(5)) }
})

const doc = {
  generated: new Date().toISOString().slice(0, 10),
  source: 'WePrize entry log: distinct free contests our bots entered, Sep–Nov 2026',
  method: 'Prize values from official rules. Entrant counts are not published, so we use conservative estimates by prize size (5,000 to 300,000 entrants per contest). Win chance per entry = prizes ÷ estimated entrants.',
  tiers: ENTRANT_TIERS.map(([max, e]) => ({ under: max === Infinity ? null : max, entrants: e })),
  totalPrizeValue: pool.reduce((a, x) => a + x.v * x.n, 0),
  hwShare: Number((pool.filter((x) => x.c === 'wellness').length / pool.length).toFixed(2)),
  packs,
  pool,
}
fs.writeFileSync(out, JSON.stringify(doc))
console.log(`pool=${pool.length} wellness=${doc.hwShare} totalValue=${doc.totalPrizeValue}`)
for (const p of packs) console.log(p.id, 'K', p.entries, 'EV $' + p.ev, 'P(any)', p.pAny, 'P(>=1k)', p.pBig)
