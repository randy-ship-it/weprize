import { lazy, Suspense, useState } from 'react'
import { ArrowDown } from 'lucide-react'
import { EvBoard } from '../components/EvBoard'
import { HeroReel } from '../components/HeroReel'
import { Plans } from '../components/Plans'
import { ExplainerVideo } from '../components/ExplainerVideo'
import { CasinoCompare } from '../components/CasinoCompare'
import { PartnerBand } from '../components/PartnerBand'
import ShareBar from '../components/ShareBar'
import { moneyBig, moneyEv, openCards } from '../lib/ev'
import type { Plan } from '../components/FreeEntries'

// The free-entry form pulls in the contest feed (~380 kB), so it loads after first paint.
const FreeEntries = lazy(() => import('../components/FreeEntries').then((m) => ({ default: m.FreeEntries })))

/** White home: one headline, the priced contest board, two plans, a free start. */
export function Home() {
  const [plan, setPlan] = useState<Plan>('free')
  const open = openCards().filter((c) => !c.soon)
  const pot = open.reduce((a, c) => a + c.v, 0)
  const avg = open.reduce((a, c) => a + c.ev, 0) / Math.max(1, open.length)
  const stats: [string, string][] = [
    [String(open.length), 'open contests'],
    [moneyBig(pot), 'in prizes'],
    [moneyEv(avg), 'avg EV per entry, est.'],
  ]

  return (
    <div>
      <section className="mx-auto grid max-w-[1100px] items-center gap-10 px-4 pb-14 pt-14 sm:pb-20 sm:pt-24 lg:grid-cols-[minmax(0,1fr)_260px] lg:gap-16">
        <div className="min-w-0">
        <p className="text-sm font-semibold text-teal-600">Free contests, entered for you</p>
        <h1 className="mt-3 max-w-3xl text-balance text-[clamp(2.5rem,9vw,4.75rem)] font-extrabold leading-[1.04] tracking-tight text-navy-950">
          <span className="block">Don&apos;t play the odds.</span>
          <span className="block text-teal-600">Be the house.</span>
        </h1>
        <p className="mt-5 max-w-xl text-lg text-slate-600">We enter free contests and show the math on every one.</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <a href="#free" className="btn-primary inline-flex items-center justify-center px-7 py-4 text-base">
            Get free entries
          </a>
          <a href="#odds" className="btn-ghost inline-flex items-center justify-center gap-2 px-7 py-4 text-base text-navy-950">
            See the odds
            <ArrowDown className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          </a>
        </div>
        <p className="mt-3 text-sm text-slate-500">No purchase necessary.</p>
        <dl className="mt-12 grid grid-cols-3 gap-4 border-t border-[#E6E9EE] pt-6 sm:max-w-xl">
          {stats.map(([v, k]) => (
            <div key={k} className="min-w-0">
              <dd className="tabular text-2xl font-extrabold tracking-tight text-navy-950 sm:text-3xl">{v}</dd>
              <dt className="text-xs text-slate-500">{k}</dt>
            </div>
          ))}
        </dl>
        </div>
        <HeroReel />
      </section>

      <EvBoard />
      <ExplainerVideo />
      <Plans />
      <CasinoCompare />
      <Suspense fallback={<div className="min-h-[320px]" />}>
        <FreeEntries plan={plan} onPlan={setPlan} />
      </Suspense>

      <div className="mx-auto max-w-3xl px-4 pb-12">
        <ShareBar />
      </div>
      <PartnerBand />
    </div>
  )
}
