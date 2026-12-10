import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { createCheckout } from '../lib/api'
import { getInboundRef } from '../lib/shareRef'
import { loadPrepayIdentity } from '../lib/prepayIdentity'
import { PAID_PLANS } from '../data/plans'
import { getAttribution, loadConfig, track } from '../lib/track'
import { RulesLinks } from './RulesLinks'
import { ELIGIBILITY } from '../lib/org'

export const WAITLIST_CONSENT_TEXT =
  'I agree to receive WePrize emails about free Canada (excluding Quebec) and US contests and optional assist packs. Contests stay free. Optional packs buy research and time only, not better odds. We cannot influence who wins. Unsubscribe anytime.'

/** Paid tier. Flag off (default): free founding-member waitlist, email plus unticked consent, no card. Flag on (WEPRIZE_PAID_CHECKOUT=1): the existing All in checkout. */
export function PaidTier({ id = 'plans' }: { id?: string }) {
  const [open, setOpen] = useState<boolean | null>(null)
  useEffect(() => {
    let live = true
    void loadConfig().then((c) => live && setOpen(Boolean(c.paid_checkout)))
    return () => {
      live = false
    }
  }, [])
  const plan = PAID_PLANS.once
  return (
    <section id={id} className="scroll-mt-16 border-t border-[#E6E9EE] bg-[#F8FAFB] py-12 sm:py-16" aria-labelledby={`${id}-h`}>
      <div className="mx-auto max-w-[1100px] px-4">
        <div className="mx-auto max-w-lg rounded-2xl border border-[#E6E9EE] bg-white p-5 sm:p-6">
          {open === false ? (
            <>
              <p className="text-sm font-semibold text-teal-600">Free to join</p>
              <h2 id={`${id}-h`} className="mt-1 text-3xl font-extrabold tracking-tight text-navy-950">Founding-member waitlist</h2>
              <p className="mt-2 text-base text-slate-600">
                Paid plans are not open yet. Join the founding-member waitlist for free and we will email you before they open.
              </p>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-600">
                <li>Free. No card, no charge.</li>
                <li>Every contest stays free to enter yourself. No purchase necessary.</li>
                <li>{ELIGIBILITY}</li>
              </ul>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-teal-600">Paid plan</p>
              <h2 id={`${id}-h`} className="mt-1 text-3xl font-extrabold tracking-tight text-navy-950">{plan.name}</h2>
              <p className="mt-2 text-base text-slate-600">
                We enter the free contests we can file for you automatically, about 6 to 15 a month. {plan.monthly}/mo, {plan.billed}.
              </p>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-600">
                <li>You pay for our time. It does not buy better odds.</li>
                <li>Cancel any time.</li>
                <li>Every contest stays free to enter yourself. No purchase necessary.</li>
              </ul>
            </>
          )}
          {open === null ? <div className="mt-5 min-h-[120px]" aria-hidden="true" /> : open ? <Checkout /> : <Waitlist />}
          <RulesLinks className="mt-4" />
        </div>
      </div>
    </section>
  )
}

function Waitlist() {
  const [email, setEmail] = useState('')
  const [agree, setAgree] = useState(false)
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle')
  const [err, setErr] = useState<string | null>(null)
  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return setErr('That email looks off.')
    if (!agree) return setErr('Tick the box to join the founding-member waitlist.')
    setState('busy')
    track('paid_tier_waitlist')
    try {
      const res = await fetch('/api/audience/consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase(), consent: true, source: 'pricing', plan_interest: 'founding_member_waitlist', attr: getAttribution() }),
      })
      if (!res.ok) throw new Error('save')
      setState('done')
    } catch {
      setErr('Could not save that. Try again in a minute.')
      setState('idle')
    }
  }
  if (state === 'done')
    return (
      <p className="mt-5 rounded-xl bg-[#F3F5F8] px-4 py-3 text-sm text-navy-950" role="status">
        You are on the founding-member waitlist. It is free and nothing was charged. We will email you before paid plans open.
      </p>
    )
  return (
    <form onSubmit={submit} className="mt-5 space-y-3" noValidate>
      <label className="block text-sm font-medium text-slate-700">
        Your email
        <input type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="mt-1 w-full rounded-xl border border-navy-950/15 bg-white px-3 py-3 text-base outline-none focus:border-teal-600" />
      </label>
      <label className="flex cursor-pointer items-start gap-2 text-xs leading-relaxed text-slate-600">
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[#0A7C5A]" />
        <span>
          {WAITLIST_CONSENT_TEXT} See the <Link to="/privacy" className="underline">privacy policy</Link>.
        </span>
      </label>
      {err ? <p className="text-sm text-rose-600" role="alert">{err}</p> : null}
      <button type="submit" disabled={state === 'busy'} className="btn-primary w-full px-6 py-3.5 text-base disabled:opacity-60" data-testid="plan-waitlist">
        {state === 'busy' ? 'Saving…' : 'Join the founding-member waitlist'}
      </button>
      <p className="text-xs text-slate-500">No card. No charge.</p>
    </form>
  )
}

function Checkout() {
  const plan = PAID_PLANS.once
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function go() {
    if (busy) return
    setBusy(true)
    setError(null)
    track('paid_checkout_click')
    try {
      const { url } = await createCheckout('once', getInboundRef(), loadPrepayIdentity()?.email)
      if (!url) throw new Error('missing_url')
      window.location.href = url
    } catch (err) {
      const detail = (err as { detail?: { message?: string } }).detail
      setError(detail?.message || 'Could not start checkout. Nothing was charged. Try again in a minute.')
      setBusy(false)
    }
  }
  return (
    <div className="mt-5">
      <button type="button" onClick={go} disabled={busy} className="btn-primary w-full px-7 py-4 text-base disabled:opacity-60" data-testid="plan-checkout">
        {busy ? 'Starting checkout…' : plan.cta}
      </button>
      {error ? <p className="mt-3 text-sm text-rose-600" role="alert">{error}</p> : null}
      <p className="mt-3 text-xs text-slate-500">Secure checkout by Stripe. Renews yearly until you cancel.</p>
    </div>
  )
}
