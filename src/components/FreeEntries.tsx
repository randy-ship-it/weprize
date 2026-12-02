import { useMemo, useRef, useState, type FormEvent } from 'react'
import { CircleCheck, Sparkles } from 'lucide-react'
import { useContests } from '../hooks/useContests'
import { crankPool, drawCrank, type CrankPick } from '../lib/crankPicks'
import { createCheckout } from '../lib/api'
import { PAID_PLANS, PUBLIC_PAID_PACKS, type PaidPackId } from '../data/plans'
import { getInboundRef } from '../lib/shareRef'
import { savePrepayIdentity } from '../lib/prepayIdentity'
import { PrizeIcon } from './PrizeIcon'

const PROVINCES = ['AB', 'BC', 'MB', 'NB', 'NL', 'NS', 'NT', 'NU', 'ON', 'PE', 'QC', 'SK', 'YT']
const FREE_COUNT = 12

export type Plan = 'free' | PaidPackId
type Phase = 'idle' | 'won' | 'saving' | 'done'

const input =
  'mt-1 w-full rounded-xl border border-[#D9DEE5] bg-white px-3 py-2.5 text-sm text-navy-950 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20'

/** Free first round: match 12 open free contests, then claim them. Same endpoints as before. */
export function FreeEntries({ plan, onPlan }: { plan: Plan; onPlan: (p: Plan) => void }) {
  const { contests } = useContests()
  const pool = useMemo(() => crankPool(contests), [contests])
  const [phase, setPhase] = useState<Phase>('idle')
  const [picks, setPicks] = useState<CrankPick[]>([])
  const formRef = useRef<HTMLDivElement>(null)
  const [form, setForm] = useState({ name: '', email: '', city: '', province: 'ON', age_band: '25-34' })
  const [agree, setAgree] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [already, setAlready] = useState(false)
  const [paidNote, setPaidNote] = useState<string | null>(null)

  function pull() {
    setPicks(drawCrank(pool, FREE_COUNT))
    setPhase('won')
    window.setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120)
  }
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }))

  async function claim(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    if (!form.name.trim().includes(' ')) return setErr('Add your first and last name, as contests need it.')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return setErr('That email looks off.')
    if (!form.city.trim()) return setErr('Add your city.')
    if (!agree) return setErr('Tick the box so we can enter you and email you about it.')
    setPhase('saving')
    try {
      const res = await fetch('/api/consumers/survey', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          email: form.email.trim().toLowerCase(),
          name: form.name.trim(),
          household: '1',
          interests: `crank_free:${picks.map((p) => p.id).join(',')}`,
          free_count: picks.length,
          birch_license_ok: false,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || 'Could not save. Try again.')
      setAlready(Boolean(data.jackpot_already))
      void fetch('/api/audience/consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: form.email, consent: true, source: 'home', plan_interest: plan }),
      }).catch(() => {})
      if (plan !== 'free') {
        savePrepayIdentity(form.email, form.name)
        try {
          const { url } = await createCheckout(plan, getInboundRef(), form.email.trim().toLowerCase())
          if (url) {
            window.location.href = url
            return
          }
          throw new Error('missing_url')
        } catch (ex) {
          // Never fall back to a Payment Link: those are the old one-time / monthly prices.
          setPaidNote(checkoutMessage(ex))
        }
      }
      setPhase('done')
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Could not save. Try again.')
      setPhase('won')
    }
  }

  const tab = (id: Plan, label: string) => (
    <button
      key={id}
      type="button"
      aria-pressed={plan === id}
      onClick={() => onPlan(id)}
      className={`min-w-0 rounded-xl border px-3 py-2.5 text-left text-sm transition ${
        plan === id ? 'border-teal-600 bg-teal-600/5' : 'border-[#E6E9EE] hover:border-slate-400'
      }`}
    >
      <span className="block font-semibold text-navy-950">{label}</span>
      <span className="block text-xs text-slate-500">{id === 'free' ? '$0' : `${PAID_PLANS[id].monthly}/mo, ${PAID_PLANS[id].billed.replace('billed ', '')}`}</span>
    </button>
  )

  return (
    <section id="free" className="scroll-mt-16 border-t border-[#E6E9EE] py-14 sm:py-20" aria-labelledby="free-h">
      <div className="mx-auto max-w-[1100px] px-4">
        <div className="max-w-xl">
        <h2 id="free-h" className="text-3xl font-extrabold tracking-tight text-navy-950 sm:text-4xl">
          Start free.
        </h2>
        <p className="mt-2 text-base text-slate-600">We match 12 open contests and enter you. No purchase necessary.</p>

        {phase === 'idle' ? (
          <button type="button" onClick={pull} className="btn-primary mt-6 inline-flex w-full items-center justify-center gap-2 px-6 py-4 text-base sm:w-auto">
            <Sparkles className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            Match my 12 free contests
          </button>
        ) : null}

        {picks.length > 0 && phase !== 'done' ? (
          <div ref={formRef} className="mt-6 scroll-mt-20">
            <ul className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2">
              {picks.map((p, i) => (
                <li
                  key={p.id}
                  className="crank-pop flex min-w-0 items-center gap-3 rounded-xl border border-[#E6E9EE] bg-white px-3 py-2.5"
                  style={{ animationDelay: `${i * 40}ms` }}
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-teal-600/10 text-teal-600" aria-hidden>
                    <PrizeIcon kind={p.kind} className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-navy-950">{p.prize}</span>
                    <span className="block truncate text-xs text-slate-500">
                      {p.host}
                      {p.closesInDays != null ? ` · ${p.closesInDays}d left` : ''}
                    </span>
                  </span>
                </li>
              ))}
            </ul>

            <form onSubmit={claim} className="mt-6 space-y-3 rounded-2xl border border-[#E6E9EE] bg-white p-4 sm:p-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Full name" value={form.name} onChange={(v) => set('name', v)} auto="name" />
                <Field label="Email" type="email" value={form.email} onChange={(v) => set('email', v)} auto="email" />
                <Field label="City" value={form.city} onChange={(v) => set('city', v)} auto="address-level2" />
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-xs font-medium text-slate-600">
                    Province
                    <select value={form.province} onChange={(e) => set('province', e.target.value)} className={input}>
                      {PROVINCES.map((p) => (
                        <option key={p}>{p}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-xs font-medium text-slate-600">
                    Age
                    <select value={form.age_band} onChange={(e) => set('age_band', e.target.value)} className={input}>
                      {['18-24', '25-34', '35-44', '45-54', '55+'].map((a) => (
                        <option key={a}>{a}</option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-[minmax(0,1fr)] gap-2 pt-1 sm:grid-cols-2">
                {tab('free', 'Free')}
                {PUBLIC_PAID_PACKS.map((id) => tab(id, PAID_PLANS[id].name))}
              </div>
              {plan !== 'free' ? <p className="text-xs text-slate-500">Next you go to secure Stripe Checkout. $96 CAD billed yearly, renews, cancel anytime. You pay for our time, not better odds.</p> : null}

              <label className="flex cursor-pointer items-start gap-2 text-xs leading-relaxed text-slate-600">
                <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#0A7C5A]" />
                <span>WePrize can enter these free contests in my name and email me about them. Unsubscribe anytime.</span>
              </label>
              {err ? <p className="text-sm text-rose-600">{err}</p> : null}
              <button type="submit" disabled={phase === 'saving'} className="btn-primary w-full px-6 py-3.5 text-base disabled:opacity-60">
                {phase === 'saving' ? 'Saving…' : plan === 'free' ? `Enter me in ${picks.length} free` : 'Continue to checkout'}
              </button>
              <p className="text-center text-[11px] text-slate-500">No purchase necessary to enter any contest.</p>
            </form>
            <button type="button" onClick={pull} className="mt-3 text-sm font-semibold text-slate-600 underline-offset-4 hover:text-navy-950 hover:underline">
              Pull again
            </button>
          </div>
        ) : null}

        {phase === 'done' ? (
          <div className="mt-6 rounded-2xl border border-teal-600 bg-white p-6 text-center">
            <CircleCheck className="mx-auto h-9 w-9 text-teal-600" strokeWidth={1.75} aria-hidden="true" />
            <h3 className="mt-2 text-xl font-bold text-navy-950">{already ? 'Your free round is already claimed' : "You're in"}</h3>
            <p className="mt-1 text-sm text-slate-600">
              {already ? 'The free first round is one per person.' : `We'll enter you in ${picks.length} contests and email ${form.email} when done.`}
            </p>
            {paidNote ? (
              <p className="mt-3 rounded-xl bg-[#F3F5F8] px-3 py-2 text-sm text-navy-950" role="status">
                {paidNote}
              </p>
            ) : null}
          </div>
        ) : null}
        </div>
      </div>
    </section>
  )
}

function Field(props: { label: string; value: string; onChange: (v: string) => void; type?: string; auto?: string }) {
  return (
    <label className="block text-xs font-medium text-slate-600">
      {props.label}
      <input type={props.type || 'text'} value={props.value} autoComplete={props.auto} onChange={(e) => props.onChange(e.target.value)} className={input} />
    </label>
  )
}

function checkoutMessage(ex: unknown): string {
  const d = (ex as { detail?: { error?: string } })?.detail
  if (d?.error === 'paid_not_open') {
    return "Paid plans are paused for a moment, so nothing was charged. Your free round is saved."
  }
  return 'We could not start checkout, so nothing was charged. Try again in a minute.'
}
