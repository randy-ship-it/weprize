import { useMemo, useState } from 'react'
import { CalendarClock, Repeat, Clock } from 'lucide-react'
import { PrizeIcon } from './PrizeIcon'
import { closesLabel, level, moneyEv, moneyWhole, oneIn, openCards, pips, type EvCard } from '../lib/ev'

const STEPS = [100, 500, 1000, 2500, 5000, 10000, 50000]
const HUMANOID_VALUE = 5000

function Meter({ odds }: { odds: number }) {
  const on = pips(odds)
  return (
    <div className="flex items-center gap-2" role="img" aria-label={`Odds meter ${on} of 5, ${level(odds)}`}>
      <span className="meter w-24">
        {[1, 2, 3, 4, 5].map((i) => (
          <i key={i} className={i <= on ? 'on' : ''} />
        ))}
      </span>
      <span className="text-xs font-semibold text-slate-600">{level(odds)}</span>
    </div>
  )
}

function Stat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-medium text-slate-500">{label}</p>
      <p className={`tabular truncate text-sm font-bold ${strong ? 'text-teal-600' : 'text-navy-950'}`}>{value}</p>
    </div>
  )
}

function ContestCard({ c }: { c: EvCard }) {
  return (
    <article className="flex min-w-0 flex-col rounded-2xl border border-[#E6E9EE] bg-white p-4" data-testid="ev-card">
      <div className="flex items-center justify-between gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-teal-600/10 text-teal-600">
          <PrizeIcon kind={c.c} className="h-4 w-4" />
        </span>
        <span className="flex items-center gap-1.5">
          {c.daily ? (
            <span className="pill">
              <Repeat className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
              Daily
            </span>
          ) : null}
          {c.close ? (
            <span className="pill">
              <CalendarClock className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
              {closesLabel(c.close)}
            </span>
          ) : null}
        </span>
      </div>
      <h3 className="mt-3 line-clamp-2 min-h-[2.5rem] text-[15px] font-semibold leading-snug text-navy-950">{c.l}</h3>
      <p className="mt-2 flex items-baseline gap-2">
        <span className="tabular text-3xl font-extrabold tracking-tight text-navy-950">{moneyWhole(c.v)}</span>
        <span className="text-xs text-slate-500">{c.n > 1 ? `${c.n} prizes` : 'prize value'}</span>
      </p>
      <div className="mt-3">
        <Meter odds={c.odds} />
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#E6E9EE] pt-3">
        <Stat label="Odds, est." value={oneIn(c.odds)} />
        <Stat label="Entrants, est." value={c.e.toLocaleString('en-CA')} />
        <Stat label="EV / entry, est." value={moneyEv(c.ev)} strong />
      </div>
    </article>
  )
}

/** Placeholder: organic WePrize contest, rules pending. Slider moves the entrant count; the math follows. */
function HumanoidCard() {
  const [i, setI] = useState(2)
  const n = STEPS[i]
  const ev = HUMANOID_VALUE / n
  return (
    <article className="flex min-w-0 flex-col rounded-2xl border border-navy-950 bg-white p-4 sm:col-span-2 lg:col-span-1" data-testid="humanoid-card">
      <div className="flex items-center justify-between gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-navy-950 text-white">
          <PrizeIcon kind="robot" className="h-4 w-4" />
        </span>
        <span className="chip-soon">
          <Clock className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
          Coming soon
        </span>
      </div>
      <h3 className="mt-3 text-[15px] font-semibold leading-snug text-navy-950">Humanoid for Home: 12 months with a home humanoid robot</h3>
      <p className="mt-2 flex items-baseline gap-2">
        <span className="tabular text-3xl font-extrabold tracking-tight text-navy-950">{moneyWhole(HUMANOID_VALUE)}+</span>
        <span className="text-xs text-slate-500">placeholder value, est.</span>
      </p>
      <div className="mt-3">
        <Meter odds={n} />
      </div>
      <label className="mt-3 block text-[11px] font-medium text-slate-500">
        If entrants are <span className="tabular font-bold text-navy-950">{n.toLocaleString('en-CA')}+</span>
        <input
          type="range"
          min={0}
          max={STEPS.length - 1}
          step={1}
          value={i}
          onChange={(e) => setI(Number(e.target.value))}
          className="wp-range mt-1"
          aria-label="Estimated entrants"
        />
      </label>
      <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#E6E9EE] pt-3">
        <Stat label="Odds, est." value={`${oneIn(n)}+`} />
        <Stat label="Entrants, est." value={`${n.toLocaleString('en-CA')}+`} />
        <Stat label="EV / entry, est." value={moneyEv(ev)} strong />
      </div>
      <p className="mt-3 text-xs text-slate-500">Rules pending. Not open for entry.</p>
    </article>
  )
}

type Tab = 'ev' | 'prize'

export function EvBoard() {
  const open = useMemo(() => openCards(), [])
  const real = useMemo(() => open.filter((c) => !c.soon), [open])
  const [tab, setTab] = useState<Tab>('ev')
  const [all, setAll] = useState(false)
  const sorted = useMemo(() => [...real].sort((a, b) => (tab === 'ev' ? b.ev - a.ev : b.v - a.v)), [real, tab])
  const shown = all ? sorted : sorted.slice(0, 5)
  const tabBtn = (t: Tab, label: string) => (
    <button
      type="button"
      onClick={() => setTab(t)}
      aria-pressed={tab === t}
      className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
        tab === t ? 'bg-navy-950 text-white' : 'bg-[#F3F5F8] text-slate-600 hover:text-navy-950'
      }`}
    >
      {label}
    </button>
  )
  return (
    <section id="odds" className="scroll-mt-16 border-t border-[#E6E9EE] py-14 sm:py-20" aria-labelledby="odds-h">
      <div className="mx-auto max-w-[1100px] px-4">
        <h2 id="odds-h" className="text-3xl font-extrabold tracking-tight text-navy-950 sm:text-4xl">
          Every contest, priced.
        </h2>
        <p className="mt-2 text-base text-slate-600">The odds and expected value of one free entry.</p>
        <div className="mt-6 flex gap-2">
          {tabBtn('ev', 'Best value')}
          {tabBtn('prize', 'Biggest prizes')}
        </div>
        <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <HumanoidCard />
          {shown.map((c) => (
            <ContestCard key={c.id} c={c} />
          ))}
        </div>
        {real.length > 5 ? (
          <button
            type="button"
            onClick={() => setAll((a) => !a)}
            className="btn-ghost mt-5 w-full px-5 py-3 text-sm text-navy-950 sm:w-auto"
          >
            {all ? 'Show fewer' : `Show all ${real.length} contests`}
          </button>
        ) : null}
        <p className="mt-5 text-xs text-slate-500">
          Estimates, not guarantees. EV is the average win per entry; most entries win nothing. The board lists every open contest. All in only enters the ones we can file automatically.
        </p>
      </div>
    </section>
  )
}
