import { PACKS, chancePct, moneyBig, moneyWhole } from '../lib/ev'

type Year = (typeof PACKS)[number]['year'] & { coming?: { perDollar: number; pAny: number; potEntered: number; entries?: number } }

/** Largest single prize in the entered pool: $10,000 today. With the headless runner the pool adds up to $24,000. */
const BIGGEST_TODAY = 10000
const BIGGEST_COMING = 24000

/** Typical casino slot payback, one fixed figure. Nevada statewide slots, 2025 hold 7.14% → about $0.93 per $1 wagered.
 * Source: UNLV Center for Gaming Research, March 2026 report (verified). Not a "coming" number and not a claim of better odds. */
const CASINO_RTP = 0.93
const CASINO_SOURCE = {
  href: 'https://www.library.unlv.edu/gaming/reports/nv_slot_hold.pdf',
  label: 'UNLV Center for Gaming Research, Nevada slot hold, March 2026',
}

function Bar({ pct, tone, children }: { pct: number; tone: 'navy' | 'green' | 'soft'; children: React.ReactNode }) {
  const bg = tone === 'navy' ? 'bg-navy-950' : tone === 'green' ? 'bg-teal-600' : 'bg-teal-600/35'
  return (
    <div className="flex items-center gap-3">
      <div className="h-7 min-w-0 flex-1 overflow-hidden rounded-md bg-[#F1F4F7]">
        <div className={`h-full rounded-md ${bg}`} style={{ width: `${Math.max(2, Math.min(100, pct))}%` }} />
      </div>
      <span className="tabular w-[8.5rem] shrink-0 text-right text-sm font-bold text-navy-950">{children}</span>
    </div>
  )
}

function Row({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="py-5">
      <h3 className="text-base font-bold text-navy-950">{title}</h3>
      {hint ? <p className="mb-3 text-xs text-slate-500">{hint}</p> : <div className="mb-3" />}
      <div className="space-y-2.5">{children}</div>
    </div>
  )
}

function Tag({ children }: { children: React.ReactNode }) {
  return <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{children}</p>
}

export function CasinoCompare({ id = 'compare' }: { id?: string }) {
  const y = PACKS[0].year as Year
  const c = y.coming
  const now = Math.round(y.perDollar * 100) / 100
  const soon = c ? Math.round(c.perDollar * 100) / 100 : null
  return (
    <section id={id} className="scroll-mt-16 border-t border-[#E6E9EE] bg-white py-12 sm:py-16" aria-labelledby={`${id}-h`}>
      <div className="mx-auto max-w-[1100px] px-4">
        <h2 id={`${id}-h`} className="text-3xl font-extrabold tracking-tight text-navy-950 sm:text-4xl">Casino vs. All in, same $96</h2>
        <p className="mt-2 max-w-2xl text-base text-slate-600">
          A casino pays back more per $1 on average. The difference is the ceiling: with All in, $96 a year is the most you can spend.
        </p>

        <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-x-10 divide-y divide-[#E6E9EE] rounded-2xl border border-[#E6E9EE] px-5 sm:px-7 lg:grid-cols-2 lg:divide-y-0">
          <div className="divide-y divide-[#E6E9EE]">
            <Row title="Typical payback per $1" hint="Casino: typical Nevada slot return, one published average. All in figures are estimates for the $96 year.">
              <Tag>Casino, typical</Tag>
              <Bar pct={CASINO_RTP * 100} tone="navy">{`$${CASINO_RTP.toFixed(2)} typical`}</Bar>
              <Tag>All in, est.</Tag>
              <Bar pct={now * 100} tone="green">{`$${now.toFixed(2)} today`}</Bar>
              {soon ? <Bar pct={soon * 100} tone="soft">{`$${soon.toFixed(2)} coming, All in`}</Bar> : null}
            </Row>
            <Row title="Most you can lose" hint="Casino: you can lose it all in one session and play again.">
              <Tag>Casino</Tag>
              <Bar pct={100} tone="navy">$96, each session</Bar>
              <Tag>All in</Tag>
              <Bar pct={100} tone="green">$96, per year. Capped.</Bar>
            </Row>
          </div>
          <div className="divide-y divide-[#E6E9EE] border-t border-[#E6E9EE] lg:border-t-0">
            <Row title="Best case: biggest single prize in the pool" hint="Retail value. Most entries win nothing.">
              <Tag>All in, est.</Tag>
              <Bar pct={(BIGGEST_TODAY / BIGGEST_COMING) * 100} tone="green">{moneyWhole(BIGGEST_TODAY)} today</Bar>
              <Bar pct={100} tone="soft">{`up to ${moneyWhole(BIGGEST_COMING)} coming`}</Bar>
              <Tag>Casino</Tag>
              <p className="text-sm text-slate-500">Varies by game. Big wins are rare.</p>
            </Row>
            <Row title="What $96 a year buys" hint="Chances at prizes, not better odds.">
              <dl className="grid grid-cols-3 gap-3 text-center">
                {[
                  [String(y.entries), 'entries a year'],
                  [chancePct(y.pAny), 'chance to win something'],
                  [moneyBig(y.potEntered), 'prize pot entered'],
                ].map(([v, k]) => (
                  <div key={k} className="rounded-xl bg-[#F8FAFB] px-2 py-3">
                    <dd className="tabular text-xl font-extrabold text-navy-950">{v}</dd>
                    <dt className="text-[11px] leading-tight text-slate-500">{k}</dt>
                  </div>
                ))}
              </dl>
              {c ? (
                <p className="text-xs text-slate-500">
                  Coming with the headless runner: {c.entries} entries, {chancePct(c.pAny)}, {moneyBig(c.potEntered)} pot.
                </p>
              ) : null}
            </Row>
          </div>
        </div>
        <p className="mt-4 max-w-3xl text-xs leading-relaxed text-slate-500">
          Estimates, not guarantees. The price pays for the computing time (tokens) it takes to enter every contest for you in the background, not better odds. We cannot influence who wins. Casino figure is typical Nevada slot payback (statewide 2025 hold 7.14%, or about $0.93 back per $1 wagered; 2004–2026 average is also about $0.93). It is not a coming number and varies by market and game. No purchase necessary to enter any contest.
        </p>
        <p className="mt-2 text-xs text-slate-500">
          Source:{' '}
          <a href={CASINO_SOURCE.href} target="_blank" rel="noopener noreferrer" className="underline hover:text-navy-950">
            {CASINO_SOURCE.label}
          </a>
        </p>
      </div>
    </section>
  )
}
