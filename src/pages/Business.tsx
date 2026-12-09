import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { getAttribution, track } from '../lib/track'

const BUDGETS: [string, string][] = [
  ['under-5k', 'Under $5k'],
  ['5k-25k', '$5k to $25k'],
  ['25k-100k', '$25k to $100k'],
  ['100k+', '$100k or more'],
  ['not-sure', 'Not sure yet'],
]
const input = 'mt-1 w-full rounded-xl border border-navy-950/15 bg-white px-3 py-3 text-base outline-none focus:border-teal-600'

/** WePrize for business: consented customer data and private ad channels. No prices on the page. */
export function Business() {
  const [f, setF] = useState({ company: '', role: '', email: '', budget_band: '', goal: '', hp: '' })
  const [consent, setConsent] = useState(false)
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle')
  const [err, setErr] = useState<string | null>(null)
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    if (f.company.trim().length < 2) return setErr('Enter your company.')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) return setErr('Enter a valid work email.')
    if (!consent) return setErr('Tick the box so we can reply.')
    setState('busy')
    try {
      const res = await fetch('/api/business/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...f, consent: true, attr: getAttribution() }),
      })
      if (!res.ok) throw new Error('save')
      track('business_lead')
      setState('done')
    } catch {
      setErr('Could not send that. Try again in a minute.')
      setState('idle')
    }
  }

  return (
    <div className="max-w-3xl space-y-8">
      <header>
        <p className="section-kicker mb-1">WePrize for business</p>
        <h1 className="text-3xl font-bold tracking-tight text-navy-950">Reach people who opted in</h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600">
          WePrize members enter free contests and can choose to share survey answers with sponsors and advertisers. You get opted-in
          audiences and private ad channels, with a clear consent record behind each one.
        </p>
      </header>

      <section aria-labelledby="b-data" className="space-y-2">
        <h2 id="b-data" className="text-lg font-semibold text-navy-950">Opt-in, consented customer data</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">
          <li>Each shared record carries a consent receipt: the exact text the person agreed to, the time and the version.</li>
          <li>Only people who ticked the separate sharing box, for the categories named in it.</li>
          <li>People can withdraw at any time, and withdrawals are honoured.</li>
          <li>No resale of personal information. No sharing without that consent.</li>
        </ul>
      </section>

      <section aria-labelledby="b-ads" className="space-y-2">
        <h2 id="b-ads" className="text-lg font-semibold text-navy-950">Private ad channels</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">
          <li>Sponsored placements on WePrize, planned and booked through Birch Reserve.</li>
          <li>Survey sponsorship: your question or category in the optional member survey, through Birch Reserve.</li>
        </ul>
        <a href="https://birchreserve.net" target="_blank" rel="noopener noreferrer" className="inline-block text-sm font-semibold text-teal-600 hover:underline">
          Birch Reserve
        </a>
      </section>

      <section aria-labelledby="b-form" className="rounded-2xl border border-[#E6E9EE] bg-white p-5">
        <h2 id="b-form" className="text-lg font-semibold text-navy-950">Tell us what you need</h2>
        {state === 'done' ? (
          <p className="mt-3 rounded-xl bg-[#F3F5F8] px-4 py-3 text-sm text-navy-950" role="status">Thanks. We will reply by email.</p>
        ) : (
          <form onSubmit={submit} className="mt-3 space-y-3" noValidate>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm font-medium text-slate-700">Company<input value={f.company} onChange={(e) => set('company', e.target.value)} autoComplete="organization" className={input} /></label>
              <label className="block text-sm font-medium text-slate-700">Your role<input value={f.role} onChange={(e) => set('role', e.target.value)} autoComplete="organization-title" className={input} /></label>
              <label className="block text-sm font-medium text-slate-700">Work email<input type="email" inputMode="email" value={f.email} onChange={(e) => set('email', e.target.value)} autoComplete="email" className={input} /></label>
              <label className="block text-sm font-medium text-slate-700">
                Budget band
                <select value={f.budget_band} onChange={(e) => set('budget_band', e.target.value)} className={input}>
                  <option value="">Select</option>
                  {BUDGETS.map(([v, l]) => (<option key={v} value={v}>{l}</option>))}
                </select>
              </label>
            </div>
            <label className="block text-sm font-medium text-slate-700">Goal<textarea rows={3} value={f.goal} onChange={(e) => set('goal', e.target.value)} className={input} /></label>
            <input type="text" name="website2" tabIndex={-1} autoComplete="off" value={f.hp} onChange={(e) => set('hp', e.target.value)} className="hidden" aria-hidden="true" />
            <label className="flex cursor-pointer items-start gap-2 text-xs leading-relaxed text-slate-600">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[#0A7C5A]" />
              <span>I agree that WePrize may email me about this request. See the <Link to="/privacy" className="underline">privacy policy</Link>.</span>
            </label>
            {err ? <p className="text-sm text-rose-600" role="alert">{err}</p> : null}
            <button type="submit" disabled={state === 'busy'} className="btn-primary px-6 py-3 text-base disabled:opacity-60" data-testid="business-submit">
              {state === 'busy' ? 'Sending…' : 'Send'}
            </button>
          </form>
        )}
      </section>
    </div>
  )
}
