import { useState } from 'react'
import { createCheckout } from '../lib/api'
import { getInboundRef } from '../lib/shareRef'
import { loadPrepayIdentity } from '../lib/prepayIdentity'
import { PAID_PLANS } from '../data/plans'

/** Compact All in CTA. Checkout is unchanged: same Stripe session as the plan card. */
export function HomeCta() {
  const plan = PAID_PLANS.once
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function checkout() {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const { url } = await createCheckout('once', getInboundRef(), loadPrepayIdentity()?.email)
      if (!url) throw new Error('missing_url')
      window.location.href = url
    } catch (err) {
      const detail = (err as { detail?: { message?: string } }).detail
      setError(detail?.message || 'Could not start checkout. Nothing was charged. Try again in a minute.')
      setBusy(false)
    }
  }
  return (
    <section id="plans" className="scroll-mt-16 border-t border-[#E6E9EE] bg-[#F8FAFB] py-12 sm:py-16" aria-labelledby="plans-h">
      <div className="mx-auto max-w-[1100px] px-4">
        <div className="mx-auto max-w-lg text-center">
          <h2 id="plans-h" className="text-3xl font-extrabold tracking-tight text-navy-950 sm:text-4xl">Start All in</h2>
          <p className="mt-2 text-base text-slate-600">
            {plan.monthly}/mo, {plan.billed}. We enter every contest we can file for you automatically. You pay for our work, not better odds.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <button type="button" onClick={checkout} disabled={busy} className="btn-primary px-7 py-4 text-base disabled:opacity-60" data-testid="plan-checkout">
              {busy ? 'Starting checkout…' : plan.cta}
            </button>
            <a href="#free" className="btn-ghost px-7 py-4 text-base text-navy-950">Get free entries</a>
          </div>
          {error ? <p className="mt-3 text-sm text-rose-600" role="alert">{error}</p> : null}
          <p className="mt-3 text-xs text-slate-500">Secure checkout by Stripe. Renews yearly, cancel anytime. No purchase necessary to enter any contest.</p>
        </div>
      </div>
    </section>
  )
}
