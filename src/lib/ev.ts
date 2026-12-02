import data from '../data/evCards.json'
import pool from '../data/spinPool.json'

export type EvCard = {
  id: string
  l: string
  c: string
  v: number
  n: number
  e: number
  odds: number
  ev: number
  close: string | null
  daily: boolean
  soon: boolean
}

export const GENERATED: string = data.generated
export const ALL_CARDS = data.cards as EvCard[]
export const PACKS = pool.packs
export const INCLUDES_PLACEHOLDER = (pool as { includesPlaceholders?: boolean }).includesPlaceholders === true

export const moneyWhole = (n: number) => '$' + Math.round(n).toLocaleString('en-CA')
/** EV per entry: cents under $10, whole dollars above. */
export const moneyEv = (n: number) => (n >= 10 ? moneyWhole(n) : '$' + n.toFixed(2))
export const moneyBig = (n: number) =>
  n >= 1e6 ? '$' + (n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? '$' + Math.round(n / 1e3) + 'K' : moneyWhole(n)
export const oneIn = (n: number) => '1 in ' + Math.round(n).toLocaleString('en-CA')

const LEVELS = ['Moonshot', 'Long shot', 'Fair', 'Good', 'Hot'] as const
/** 1-5 pips from the odds of one entry (log scale). */
export function pips(odds: number): number {
  if (odds <= 500) return 5
  if (odds <= 2500) return 4
  if (odds <= 10000) return 3
  if (odds <= 50000) return 2
  return 1
}
export const level = (odds: number) => LEVELS[pips(odds) - 1]

/** Local calendar date, YYYY-MM-DD. */
export function todayLocal(now = new Date()): string {
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${m}-${d}`
}

/** Cards still open today. The page never lists a contest past its close date. */
export function openCards(today = todayLocal()): EvCard[] {
  return ALL_CARDS.filter((c) => c.soon || (c.close != null && c.close >= today))
}

export function closesLabel(close: string | null): string {
  if (!close) return ''
  const [y, m, d] = close.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })
}

/** 1.26 → "1.3%"; 0.0563 → "5.6%"; 0.9 → "90%". */
export function chancePct(p: number): string {
  const x = p * 100
  if (x < 10) return `${x.toFixed(1)}%`
  return `${Math.round(x)}%`
}
