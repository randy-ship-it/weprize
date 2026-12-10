import { lazy, Suspense, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { usePaidCheckout } from '../lib/track'
import { PaidTier } from '../components/PaidTier'
import { BirchAdSlot } from '../components/BirchAdSlot'
import { DisclaimerStrip } from '../components/DisclaimerStrip'

const PrizeTeaseData = lazy(() => import('../components/PrizeTeaseData').then((m) => ({ default: m.PrizeTeaseData })))

export function Pricing() {
  // The 300 kB contest data is not needed to read the plan: load it after the page is interactive.
  const paid = usePaidCheckout()
  const [more, setMore] = useState(false)
  useEffect(() => {
    const t = window.setTimeout(() => setMore(true), 2500)
    return () => window.clearTimeout(t)
  }, [])
  return (
    <div className="space-y-8">
      <header className="max-w-3xl">
        <p className="section-kicker mb-1">{paid ? 'Assist · CAD' : 'Founding-member waitlist · Free'}</p>
        <h1 className="text-3xl sm:text-4xl font-bold text-navy-950 tracking-tight leading-[1.12]">
          Unlock the time. Leave the contests free.
        </h1>
        {paid ? (
          <>
            <p className="text-slate-700 text-base sm:text-lg mt-3 leading-relaxed">
              One yearly plan, shown as a monthly price. It renews each year until you cancel. A contest is not
              submitted until your order shows a receipt. No purchase necessary to enter any contest.
            </p>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              The fee is research and time for free contest entries. One personal profile. Friends only with their consent
              and identity. You tap a code only when a brand asks, after a real submission.
            </p>
          </>
        ) : (
          <div data-testid="pricing-intro-free" className={paid === null ? 'invisible' : ''}>
            <p className="text-slate-700 text-base sm:text-lg mt-3 leading-relaxed">
              Paid plans are not open yet. Join the founding-member waitlist for free: no card, no charge, and we will
              email you before plans open. Every contest stays free to enter. No purchase necessary.
            </p>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Want an entry today?{' '}
              <Link to="/#free" className="font-semibold text-teal-600 underline underline-offset-2">Pick a free contest</Link>. No account needed.
            </p>
          </div>
        )}
      </header>

      <PaidTier id="plan" />

      {more ? (
        <Suspense fallback={<div className="min-h-[200px]" />}>
          <PrizeTeaseData />
        </Suspense>
      ) : null}



      <div className="rounded-2xl border border-navy-950/10 bg-white p-4 space-y-2 text-sm text-slate-600 leading-relaxed">
        <p className="font-semibold text-navy-950 text-xs uppercase tracking-wide">Personal use</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong className="text-navy-950">1 profile for you.</strong> One primary legal identity on WePrize.
          </li>
          <li>
            <strong className="text-navy-950">Friends OK</strong> only with their consent and their real identity.
          </li>
          {paid ? (
            <li>
              <strong className="text-navy-950">Max 10 purchases per person.</strong> WePrize is personal contest assist,
              not a wholesale entry service.
            </li>
          ) : null}
        </ul>
      </div>

      <p className="text-xs text-slate-600 leading-relaxed">
        Competition Act: estimates are not guarantees. We cannot influence who wins. Never better odds for paying, never
        a promised return.
      </p>
      <DisclaimerStrip />
      <BirchAdSlot slotId="pricing_footer" />
    </div>
  )
}
