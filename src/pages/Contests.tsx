import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { loadConfig } from '../lib/track'
import { ContestList } from '../components/ContestList'
import { openCards } from '../lib/ev'

/** Tight list of open contests: prize, value, close date, one odds figure. */
export function Contests() {
  const n = openCards().filter((c) => !c.soon).length
  const [paid, setPaid] = useState(false)
  useEffect(() => {
    let live = true
    void loadConfig().then((c) => live && setPaid(Boolean(c.paid_checkout)))
    return () => {
      live = false
    }
  }, [])
  return (
    <div className="mx-auto max-w-[1100px]">
      <h1 className="text-3xl font-extrabold tracking-tight text-navy-950 sm:text-4xl">Open contests</h1>
      <p className="mt-2 max-w-2xl text-base text-slate-600">
        {n} contests on the board right now. All in enters the ones we can file for you automatically.
      </p>
      <div className="mt-8 min-w-0">
        <ContestList />
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/#plans" className="btn-primary px-5 py-3 text-sm">{paid ? 'Start All in · $96/yr' : 'Join the founding-member waitlist'}</Link>
        <Link to="/#free" className="btn-ghost px-5 py-3 text-sm text-navy-950">Get free entries</Link>
      </div>
    </div>
  )
}
