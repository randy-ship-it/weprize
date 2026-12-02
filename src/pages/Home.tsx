import { lazy, Suspense, useState } from 'react'
import { Link } from 'react-router-dom'
import { HeroReel } from '../components/HeroReel'
import { PrizeMosaic } from '../components/PrizeMosaic'
import { ExplainerVideo } from '../components/ExplainerVideo'
import { CasinoCompare } from '../components/CasinoCompare'
import { HomeCta } from '../components/HomeCta'
import { PartnerBand } from '../components/PartnerBand'
import { moneyBig, openCards, PACKS } from '../lib/ev'
import type { Plan } from '../components/FreeEntries'

const FreeEntries = lazy(() => import('../components/FreeEntries').then((m) => ({ default: m.FreeEntries })))

/** Audited All in figures (tier-volumes, 1 Dec 2026) plus the live open book. No unsourced numbers. */
function headlineStats() {
  const open = openCards().filter((c) => !c.soon)
  const year = PACKS[0].year as { entries: number; potEntered: number }
  return [
    [String(open.length), 'open contests'],
    [moneyBig(year.potEntered), 'prize pot, All in, est.'],
    [String(year.entries), 'entries a year, All in, est.'],
  ] as [string, string][]
}

/** Fun, fast home: headline numbers, images, the crank, a CTA, how it works, the comparison. Contest list lives on /contests. */
export function Home() {
  const [plan, setPlan] = useState<Plan>('free')
  return (
    <div>
      <section className="mx-auto grid max-w-[1100px] items-center gap-10 px-4 pb-14 pt-14 sm:pb-20 sm:pt-24 lg:grid-cols-[minmax(0,1fr)_260px] lg:gap-16">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-teal-600">Free contests, entered for you</p>
          <h1 className="mt-3 max-w-3xl text-balance text-[clamp(2.5rem,9vw,4.75rem)] font-extrabold leading-[1.04] tracking-tight text-navy-950">
            <span className="block">Don&apos;t play the odds.</span>
            <span className="block text-teal-600">Be the house.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-slate-600">We enter free contests for you. Your $96 a year is the most you spend.</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <a href="#plans" className="btn-primary inline-flex items-center justify-center px-7 py-4 text-base">
              Start All in · $96/yr
            </a>
            <a href="#free" className="btn-ghost inline-flex items-center justify-center px-7 py-4 text-base text-navy-950">
              Get free entries
            </a>
          </div>
          <p className="mt-3 text-sm text-slate-500">No purchase necessary. You pay for our work, not better odds.</p>
          <dl className="mt-12 grid grid-cols-3 gap-4 border-t border-[#E6E9EE] pt-6 sm:max-w-xl">
            {headlineStats().map(([v, k]) => (
              <div key={k} className="min-w-0">
                <dd className="tabular text-2xl font-extrabold tracking-tight text-navy-950 sm:text-3xl">{v}</dd>
                <dt className="text-xs text-slate-500">{k}</dt>
              </div>
            ))}
          </dl>
        </div>
        <HeroReel />
      </section>

      <PrizeMosaic />

      <Suspense fallback={<div className="min-h-[240px]" />}>
        <FreeEntries plan={plan} onPlan={setPlan} />
      </Suspense>

      <HomeCta />
      <ExplainerVideo />
      <CasinoCompare />

      <div className="border-t border-[#E6E9EE] px-4 py-8 text-center">
        <Link to="/contests" className="text-sm font-semibold text-navy-950 underline-offset-4 hover:text-teal-600 hover:underline">
          See all contests
        </Link>
      </div>
      <PartnerBand />
    </div>
  )
}
