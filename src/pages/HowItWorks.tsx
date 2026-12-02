import { Link } from 'react-router-dom'
import { CasinoCompare } from '../components/CasinoCompare'
import { ExplainerVideo } from '../components/ExplainerVideo'

/** How it works: the clip, the four steps, the honest comparison. */
export function HowItWorks() {
  return (
    <div>
      <ExplainerVideo id="how" heading="How it works" />
      <div className="mx-auto max-w-[1100px] px-4 pb-10">
        <p className="max-w-2xl text-sm text-slate-600">
          A contest counts as entered only when your order shows a receipt. Some contests need a code or a captcha from you; we flag those and never solve them for you.
        </p>
      </div>
      <CasinoCompare />
      <div className="mx-auto flex max-w-[1100px] flex-wrap gap-3 px-4 py-10">
        <Link to="/#plans" className="btn-primary px-5 py-3 text-sm">See the plan</Link>
        <Link to="/contests" className="btn-ghost px-5 py-3 text-sm text-navy-950">Browse free contests</Link>
        <Link to="/methodology" className="btn-ghost px-5 py-3 text-sm text-navy-950">Methodology</Link>
      </div>
    </div>
  )
}
