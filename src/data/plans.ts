import type { PackId } from '../types/assist'

/**
 * Public paid plans. Pack ids stay stable (once = "All in"). Year-round is retired:
 * daily re-entries at the old volume are not automatable within contest rules.
 * Paid plans pay for our time entering contests, never for better odds.
 */
export type PaidPackId = Extract<PackId, 'once' | 'year_round'>
export type PublicPaidPackId = 'once'
export const PUBLIC_PAID_PACKS: PublicPaidPackId[] = ['once']

export type PaidPlan = {
  pack: PaidPackId
  name: string
  monthly: string // "$8"
  yearly: string // "$96"
  billed: string // "billed $96 yearly"
  badge?: string
  points: string[]
  cta: string
  terms: string
}

export const PAID_PLANS: Record<PaidPackId, PaidPlan> = {
  once: {
    pack: 'once',
    name: 'All in',
    monthly: '$8',
    yearly: '$96',
    billed: 'billed $96 yearly',
    points: [
      'Every contest we can enter for you automatically, about 6 to 15 a month',
      'A fresh sweep every month',
      'One person',
      'Your price pays for the computing time (tokens) it takes to enter every contest for you in the background. Not better odds.',
    ],
    cta: 'Start All in · $96/yr',
    terms: 'All in: $96 CAD billed yearly ($8/mo equivalent). Renews every year until you cancel. Cancel anytime. You pay for our time, not better odds.',
  },
  // Kept so existing orders still resolve a name. Not offered on the site.
  year_round: {
    pack: 'year_round',
    name: 'Year-round (retired)',
    monthly: '$16',
    yearly: '$192',
    billed: 'billed $192 yearly',
    points: [],
    cta: 'Not offered',
    terms: 'This plan is no longer offered.',
  },
}
