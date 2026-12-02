import type { PackId } from '../types/assist'

/**
 * Public paid plans. Both are ANNUAL auto-renewing (CAD). Pack ids are internal and stay stable:
 *   once       -> "All in"
 *   year_round -> "Year-round"
 * Mirror of server/plans.js. Change both together.
 * Paid plans pay for our time entering contests, never for better odds.
 */
export type PaidPackId = Extract<PackId, 'once' | 'year_round'>

export type PaidPlan = {
  pack: PaidPackId
  name: string
  monthly: string // "$8"
  yearly: string // "$96"
  billed: string // "billed $96 yearly"
  badge?: string
  points: string[]
  cta: string // button text
  terms: string // under the button
}

export const PAID_PLANS: Record<PaidPackId, PaidPlan> = {
  once: {
    pack: 'once',
    name: 'All in',
    monthly: '$8',
    yearly: '$96',
    billed: 'billed $96 yearly',
    points: [
      'Every open contest we can enter today',
      'Fresh sweep of new ones every month',
      'One person',
    ],
    cta: 'Start All in · $96/yr',
    terms: 'All in: $96 CAD billed yearly ($8/mo equivalent). Renews every year until you cancel. Cancel anytime.',
  },
  year_round: {
    pack: 'year_round',
    name: 'Year-round',
    monthly: '$16',
    yearly: '$192',
    billed: 'billed $192 yearly',
    badge: 'MOST ENTRIES',
    points: [
      'Everything in All in',
      'Entered as each new contest opens',
      'Daily contests re-entered daily (~150 entries a month)',
    ],
    cta: 'Start Year-round · $192/yr',
    terms: 'Year-round: $192 CAD billed yearly ($16/mo equivalent). Renews every year until you cancel. Cancel anytime.',
  },
}
