import { Link } from 'react-router-dom'
import { closesLabel, moneyWhole, oneIn, openCards, type EvCard } from '../lib/ev'
import { ELIGIBILITY } from '../lib/org'

function Row({ c }: { c: EvCard }) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-0.5 border-b border-[#E6E9EE] py-3 sm:grid-cols-[minmax(0,1fr)_7rem_6.5rem_8.5rem] sm:items-center" data-testid="contest-row">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-navy-950">{c.l}</p>
        {c.soon ? <p className="text-[11px] font-semibold text-slate-500">Coming soon · not open for entry</p> : null}
        <p className="text-[11px] text-slate-500" data-testid="eligibility">{ELIGIBILITY}</p>
      </div>
      <p className="tabular shrink-0 text-right text-sm font-extrabold text-navy-950 sm:text-left">{moneyWhole(c.v)}{c.soon ? '+' : ''}</p>
      <p className="col-span-2 flex flex-wrap gap-x-3 text-xs text-slate-500 sm:col-span-2 sm:contents">
        <span className="sm:text-sm">{c.soon ? '-' : c.close ? `Closes ${closesLabel(c.close)}` : 'Open'}</span>
        <span className="tabular sm:text-sm">{c.soon ? 'Odds pending' : oneIn(c.odds)}</span>
      </p>
    </li>
  )
}

/** Tight contest list for /contests: one compact row, one odds figure, no meters or EV. */
export function ContestList() {
  const open = openCards()
  const soon = open.filter((c) => c.soon)
  const live = open.filter((c) => !c.soon).sort((a, b) => b.v - a.v || (a.close || '').localeCompare(b.close || ''))
  const rows: EvCard[] = [...soon, ...live]
  return (
    <section>
      <header className="hidden border-b border-[#E6E9EE] pb-2 sm:grid sm:grid-cols-[minmax(0,1fr)_7rem_6.5rem_8.5rem] sm:gap-x-3">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Prize</p>
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Value</p>
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Closes</p>
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Odds, est.</p>
      </header>
      <ul className="min-w-0">{rows.map((c) => <Row key={c.id} c={c} />)}</ul>
      <p className="mt-5 text-xs leading-relaxed text-slate-500">
        Estimates, not guarantees. Odds are a model of one entry, not a promise. Most entries win nothing. We cannot influence who wins.{' '}
        No purchase necessary to enter any contest.{' '}
        <Link to="/methodology" className="underline hover:text-navy-950">Methodology</Link>
      </p>
    </section>
  )
}
