import { Link } from 'react-router-dom'
import { ExplainerVideo } from '../components/ExplainerVideo'

/** How it works: the clip, the four steps, the honest comparison. */
export function HowItWorks() {
  return (
    <div>
      <h1 className="sr-only">How it works</h1>
      <ExplainerVideo id="how" heading="How it works" />
      <div className="mx-auto max-w-[1100px] px-4 pb-10">
        <p className="max-w-2xl text-sm text-slate-600">
          A contest counts as entered only when your order shows a receipt. Some contests need a code or a captcha from you; we flag those and never solve them for you.
        </p>
      </div>
      <div className="mx-auto flex max-w-[1100px] flex-wrap gap-3 px-4 py-10">
        <Link to="/#free" className="btn-primary px-5 py-3 text-sm">Enter free now</Link>
        <Link to="/pricing" className="btn-ghost px-5 py-3 text-sm text-navy-950">See the plan</Link>
        <Link to="/contests" className="btn-ghost px-5 py-3 text-sm text-navy-950">Browse free contests</Link>
        <Link to="/methodology" className="btn-ghost px-5 py-3 text-sm text-navy-950">Methodology</Link>
      </div>
    </div>
  )
}
