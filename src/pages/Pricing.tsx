import { useMemo } from 'react'
import { useContests } from '../hooks/useContests'
import { PricingCards } from '../components/PricingCards'
import { PrizeTease } from '../components/PrizeTease'
import { BirchAdSlot } from '../components/BirchAdSlot'
import { DisclaimerStrip } from '../components/DisclaimerStrip'
import { selectPrizeExamples } from '../lib/prizeTease'
import { WaitlistForm } from '../components/WaitlistForm'

export function Pricing() {
  const { autoOkCount, contests } = useContests()
  const examples = useMemo(() => selectPrizeExamples(contests), [contests])

  return (
    <div className="space-y-8">
      <header className="max-w-3xl">
        <p className="section-kicker mb-1">Assist · CAD</p>
        <h1 className="text-3xl sm:text-4xl font-bold text-navy-950 tracking-tight leading-[1.12]">
          Unlock the time. Leave the contests free.
        </h1>
        <p className="text-slate-700 text-base sm:text-lg mt-3 leading-relaxed">
          Two yearly plans, shown as a monthly price. Both renew each year until you cancel. A contest is not
          submitted until your order shows a receipt. No purchase necessary to enter any contest.
        </p>
        <p className="text-sm text-slate-600 mt-2 leading-relaxed">
          The fee is research and time for free contest entries. One personal profile. Friends only with their consent
          and identity. You tap a code only when a brand asks, after a real submission.
        </p>
      </header>

      <PrizeTease examples={examples} />

      <PricingCards autoOkLive={autoOkCount} />

      <section className="rounded-2xl border border-teal-600/25 bg-teal-50/60 p-5 space-y-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-800 mb-1">Not ready to buy?</p>
          <h2 className="text-lg font-semibold text-navy-950">Join the free waitlist</h2>
          <p className="text-sm text-slate-600 mt-1 leading-relaxed">
            Get free Canada contest alerts first. Assist packs stay available whenever you want the research and time
            help. Estimates only. We cannot influence who wins.
          </p>
        </div>
        <WaitlistForm source="pricing" compact />
      </section>


      <div className="rounded-2xl border border-navy-950/10 bg-white p-4 space-y-2 text-sm text-slate-600 leading-relaxed">
        <p className="font-semibold text-navy-950 text-xs uppercase tracking-wide">Personal use</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong className="text-navy-950">1 profile for you.</strong> One primary legal identity on WePrize.
          </li>
          <li>
            <strong className="text-navy-950">Friends OK</strong> only with their consent and their real identity.
          </li>
          <li>
            <strong className="text-navy-950">Max 10 purchases per person.</strong> WePrize is personal contest assist,
            not a wholesale entry service.
          </li>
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
