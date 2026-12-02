import { useState } from 'react'
import { Check, Play } from 'lucide-react'
import { createCheckout } from '../lib/api'
import { getInboundRef } from '../lib/shareRef'
import { loadPrepayIdentity } from '../lib/prepayIdentity'
import { PAID_PLANS, type PaidPackId } from '../data/plans'
import { INCLUDES_PLACEHOLDER, PACKS, chancePct, moneyBig, moneyWhole } from '../lib/ev'

type Pack = (typeof PACKS)[number]
type Year = Pack['year'] & { coming?: { label: string; mean: number; perDollar: number; pAny: number; potEntered: number; contestsPerYear?: number; entries?: number } }

/** One member-year: twelve months of the automatable monthly book, plus each coming-soon contest once. */
function simulate(pack: Pack) {
  const book = pack.pool as { v: number; p: number }[]
  const soon = (pack.ph || []) as { v: number; p: number }[]
  let total = 0
  let count = 0
  for (let m = 0; m < 12; m++) for (const c of book) if (Math.random() < c.p) { total += c.v; count++ }
  for (const c of soon) if (Math.random() < c.p) { total += c.v; count++ }
  return { total, count }
}

function PlanCard({ id }: { id: PaidPackId }) {
  const plan = PAID_PLANS[id]
  const pack = PACKS.find((p) => p.id === id)!
  const y = pack.year as Year
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function checkout() {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const { url } = await createCheckout(id, getInboundRef(), loadPrepayIdentity()?.email)
      if (!url) throw new Error('missing_url')
      window.location.href = url
    } catch (err) {
      const detail = (err as { detail?: { message?: string } }).detail
      setError(detail?.message || 'Could not start checkout. Nothing was charged. Try again in a minute.')
      setBusy(false)
    }
  }
  const [runs, setRuns] = useState<{ total: number; count: number }[]>([])
  const last = runs[runs.length - 1]
  const best = runs.reduce((a, r) => Math.max(a, r.total), 0)
  const lines: [string, string, boolean][] = [
    ['$1 pays on average', `$${y.perDollar.toFixed(2)}`, true],
    ['Expected per year', moneyWhole(y.mean), false],
    ['Chance to win something this year', chancePct(y.pAny), false],
    ['Prize pot entered', moneyBig(y.potEntered), false],
  ]
  const coming = y.coming
  return (
    <article className="flex min-w-0 flex-col rounded-2xl border border-teal-600 bg-white p-5 sm:p-6" data-testid={`plan-${id}`}>
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-bold text-navy-950">{plan.name}</h3>
      </div>
      <p className="mt-3 flex items-baseline gap-1">
        <span className="tabular text-5xl font-extrabold tracking-tight text-navy-950">{plan.monthly}</span>
        <span className="text-base font-medium text-slate-500">/mo</span>
      </p>
      <p className="text-sm text-slate-500">{plan.billed}. Renews yearly, cancel anytime.</p>
      <ul className="mt-4 space-y-2 text-sm text-navy-950">
        {plan.points.map((t) => (
          <li key={t} className="flex gap-2">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" strokeWidth={2.25} aria-hidden="true" />
            <span className="min-w-0">{t}</span>
          </li>
        ))}
      </ul>

      <div className="mt-5 rounded-xl bg-[#F8FAFB] p-3">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Est. payout over a year, today</p>
        <dl className="mt-2 divide-y divide-[#E6E9EE]">
          {lines.map(([k, v, hot]) => (
            <div key={k} className="flex items-baseline justify-between gap-3 py-1.5">
              <dt className="min-w-0 text-sm text-slate-600">{k}</dt>
              <dd className={`tabular shrink-0 text-lg font-extrabold ${hot ? 'text-teal-600' : 'text-navy-950'}`}>{v}</dd>
            </div>
          ))}
        </dl>
        {coming ? (
          <p className="mt-3 text-xs leading-snug text-slate-500">
            <span className="font-semibold text-navy-950">Coming:</span> with a headless runner, about 15 contests a month,
            ${coming.perDollar.toFixed(2)} per $1 and {moneyWhole(coming.mean)} expected a year, est.
          </p>
        ) : null}
      </div>

      <div className="mt-auto flex items-center justify-between gap-3 pt-3 text-sm">
        <button
          type="button"
          onClick={() => setRuns((r) => [...r, simulate(pack)])}
          className="btn-ghost inline-flex items-center gap-1.5 px-3 py-2 text-xs text-navy-950"
        >
          <Play className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
          Simulate a year
        </button>
        <p className="tabular min-w-0 text-right text-xs text-slate-600" aria-live="polite">
          {last ? (
            <>
              Run {runs.length}: <b className="text-navy-950">{moneyWhole(last.total)}</b>
              {runs.length > 1 ? ` · best ${moneyWhole(best)}` : ''}
            </>
          ) : (
            'Run it a few times.'
          )}
        </p>
      </div>

      <button type="button" onClick={checkout} disabled={busy} className="btn-primary mt-4 w-full px-5 py-3.5 text-base disabled:opacity-60" data-testid="plan-checkout">
        {busy ? 'Starting checkout…' : plan.cta}
      </button>
      {error ? <p className="mt-2 text-sm text-rose-600" role="alert">{error}</p> : null}
      <p className="mt-2 text-center text-[11px] text-slate-500">Secure checkout by Stripe. Renews yearly, cancel anytime.</p>
    </article>
  )
}

export function Plans() {
  return (
    <section id="plans" className="scroll-mt-16 border-t border-[#E6E9EE] bg-[#F8FAFB] py-14 sm:py-20" aria-labelledby="plans-h">
      <div className="mx-auto max-w-[1100px] px-4">
        <h2 id="plans-h" className="text-3xl font-extrabold tracking-tight text-navy-950 sm:text-4xl">
          Same odds. We do the entering.
        </h2>
        <p className="mt-2 text-base text-slate-600">Paid plans cover our time, not better odds. Billed yearly, cancel anytime.</p>
        <div className={`mt-8 grid grid-cols-[minmax(0,1fr)] gap-4 ${PACKS.length > 1 ? 'md:grid-cols-2' : 'mx-auto max-w-md'}`}>
          {PACKS.map((p) => (
            <PlanCard key={p.id} id={p.id as PaidPackId} />
          ))}
        </div>
        <p className="mt-5 text-xs text-slate-500">
          Estimates, not guarantees. Middle case, today, from contests we can enter automatically. Prize values are retail, not cash. Most entries win nothing.
          {INCLUDES_PLACEHOLDER ? ' Coming figures include one coming-soon contest (est.).' : ''} No purchase necessary to enter any contest.
        </p>
      </div>
    </section>
  )
}
