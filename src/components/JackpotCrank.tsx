import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useContests } from '../hooks/useContests'
import { crankPool, drawCrank, type CrankPick } from '../lib/crankPicks'
import { createCheckout } from '../lib/api'
import { PAID_PLANS, type PaidPackId } from '../data/plans'
import { getInboundRef } from '../lib/shareRef'
import { savePrepayIdentity } from '../lib/prepayIdentity'
import { CircleCheck, Flame } from 'lucide-react'
import { PrizeIcon, REEL_KINDS, type PrizeKind } from './PrizeIcon'

const SYMBOLS: PrizeKind[] = REEL_KINDS
const PROVINCES = ['AB', 'BC', 'MB', 'NB', 'NL', 'NS', 'NT', 'NU', 'ON', 'PE', 'QC', 'SK', 'YT']
const FREE_COUNT = 12

type Plan = 'free' | PaidPackId
type Phase = 'idle' | 'spinning' | 'won' | 'saving' | 'done'

export function JackpotCrank() {
  const { contests, autoOkCount } = useContests()
  const pool = useMemo(() => crankPool(contests), [contests])
  const allCount = Math.max(autoOkCount, pool.length)
  const [phase, setPhase] = useState<Phase>('idle')
  const [picks, setPicks] = useState<CrankPick[]>([])
  const [reels, setReels] = useState<PrizeKind[]>(['top', 'gear', 'cash'])
  const [stopped, setStopped] = useState([true, true, true])
  const [lever, setLever] = useState(false)
  const timers = useRef<number[]>([])
  const stopRef = useRef([true, true, true])
  const formRef = useRef<HTMLDivElement>(null)

  const [form, setForm] = useState({ name: '', email: '', city: '', province: 'ON', age_band: '25-34' })
  const [agree, setAgree] = useState(false)
  const [plan, setPlan] = useState<Plan>('free')
  const [err, setErr] = useState<string | null>(null)
  const [already, setAlready] = useState(false)
  const [paidNote, setPaidNote] = useState<string | null>(null)
  const [streak, setStreak] = useState(readStreak)

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), [])

  function pull() {
    if (phase === 'spinning' || phase === 'saving') return
    const drawn = drawCrank(pool, FREE_COUNT)
    setPicks([])
    setPhase('spinning')
    setStreak(bumpStreak())
    buzz(30)
    setLever(true)
    setStopped([false, false, false])
    stopRef.current = [false, false, false]
    timers.current.push(window.setTimeout(() => setLever(false), 450))
    const finals = drawn.slice(0, 3).map((p) => p.kind)
    const spin = window.setInterval(() => {
      setReels((r) => r.map((v, j) => (stopRef.current[j] ? v : SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)])))
    }, 70)
    ;[900, 1350, 1800].forEach((ms, i) => {
      timers.current.push(
        window.setTimeout(() => {
          stopRef.current[i] = true
          buzz(i === 2 ? [20, 40, 60] : 15)
          setStopped((s) => s.map((v, j) => (j === i ? true : v)))
          setReels((r) => r.map((v, j) => (j === i ? finals[i] || 'top' : v)))
          if (i === 2) {
            window.clearInterval(spin)
            setReels(finals.length === 3 ? finals : (['top', 'top', 'top'] as PrizeKind[]))
            setPicks(drawn)
            setPhase('won')
            timers.current.push(
              window.setTimeout(() => document.getElementById('crank-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 500),
            )
          }
        }, ms),
      )
    })
  }

  const shown = reels

  function set<K extends keyof typeof form>(k: K, v: string) {
    setForm((f) => ({ ...f, [k]: v }))
  }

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
        const ref = getInboundRef()
        try {
          const { url } = await createCheckout(plan, ref, form.email.trim().toLowerCase())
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

  async function upgrade(pack: PaidPackId) {
    savePrepayIdentity(form.email, form.name)
    const ref = getInboundRef()
    setPaidNote(null)
    try {
      const { url } = await createCheckout(pack, ref, form.email.trim().toLowerCase())
      if (url) {
        window.location.href = url
        return
      }
      throw new Error('missing_url')
    } catch (ex) {
      setPaidNote(checkoutMessage(ex))
    }
  }

  const step = phase === 'idle' ? 0 : phase === 'spinning' ? 1 : phase === 'done' ? 3 : 2
  const ticker = useMemo(() => tickerItems(pool), [pool])

  return (
    <div className="w-full">
      {/* Live ticker: real queued free prizes only */}
      <div className="arena-ticker relative mb-6 overflow-hidden rounded-full border border-white/10 bg-white/[0.03] py-2">
        <div className="arena-marquee flex w-max gap-6 whitespace-nowrap text-xs font-semibold text-white/80">
          {[...ticker, ...ticker].map((t, i) => (
            <span key={i} className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-volt" aria-hidden />
              {t}
            </span>
          ))}
        </div>
      </div>

      {/* Streak + progress */}
      <div className="mx-auto mb-4 flex max-w-md items-center justify-between gap-3 text-xs">
        <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 font-bold ${streak > 0 ? 'bg-volt/15 text-volt' : 'bg-white/5 text-white/60'}`}>
          <Flame className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          {streak > 0 ? `${streak}-day streak` : 'Start a streak today'}
        </span>
        <span className="font-semibold text-white/60">{['Step 1 · Pull', 'Step 1 · Matching…', 'Step 2 · Claim', 'Done · You\'re in'][step]}</span>
      </div>
      <div className="mx-auto mb-5 h-2 max-w-md overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuemin={0} aria-valuemax={3} aria-valuenow={step}>
        <div className="arena-meter h-full rounded-full" style={{ width: `${[6, 38, 70, 100][step]}%` }} />
      </div>

      {/* Machine */}
      <div className="mx-auto flex max-w-md items-center justify-center gap-3">
        <div className={`arena-machine relative flex-1 rounded-[28px] p-4 pb-5 ${phase === 'spinning' ? 'is-spinning' : ''} ${phase === 'won' ? 'is-won' : ''}`}>
          <div className="mb-3 flex items-center justify-between px-1">
            <span className="text-[11px] font-black uppercase tracking-[0.25em] text-volt">WePrize</span>
            <span className="flex gap-1.5">
              {[0, 1, 2, 3, 4].map((i) => (
                <span
                  key={i}
                  className={`h-2 w-2 rounded-full ${phase === 'spinning' || (phase === 'won' && picks.length) ? 'crank-bulb' : 'bg-volt/40'}`}
                  style={{ animationDelay: `${i * 90}ms` }}
                />
              ))}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 rounded-2xl bg-black/50 p-2 ring-1 ring-white/10">
            {shown.map((s, i) => (
              <div
                key={i}
                className={`arena-reel flex h-24 items-center justify-center overflow-hidden rounded-xl text-volt sm:h-28 ${
                  stopped[i] ? 'crank-land' : 'crank-blur'
                }`}
                aria-hidden
              >
                <PrizeIcon kind={s} className="h-10 w-10 sm:h-12 sm:w-12" />
              </div>
            ))}
          </div>
          <p className="mt-3 text-center text-sm font-bold text-white" aria-live="polite">
            {phase === 'spinning'
              ? 'Matching free contests…'
              : picks.length
                ? `Matched · ${picks.length} free contests`
                : 'Pull to match your free contests'}
          </p>
        </div>

        {/* Lever */}
        <button
          type="button"
          onClick={pull}
          disabled={phase === 'spinning' || phase === 'saving'}
          aria-label="Pull the crank"
          className="group relative h-48 w-10 shrink-0 cursor-pointer disabled:cursor-wait"
        >
          <span className="absolute bottom-6 left-1/2 h-10 w-6 -translate-x-1/2 rounded-md bg-white/15" />
          <span
            className={`absolute bottom-12 left-1/2 h-32 w-2.5 origin-bottom -translate-x-1/2 rounded-full bg-gradient-to-b from-white/70 to-white/20 transition-transform duration-300 ${
              lever ? 'rotate-[160deg]' : 'group-hover:-rotate-6'
            }`}
          >
            <span className="arena-knob absolute -top-5 left-1/2 h-9 w-9 -translate-x-1/2 rounded-full" />
          </span>
        </button>
      </div>

      <div className="mx-auto mt-6 max-w-md text-center">
        {picks.length === 0 || phase === 'done' ? (
          <button
            type="button"
            onClick={pull}
            disabled={phase === 'spinning' || phase === 'saving'}
            className="arena-cta w-full rounded-2xl px-8 py-4 text-lg font-black uppercase tracking-wide disabled:opacity-60"
          >
            {phase === 'spinning' ? 'Spinning…' : 'Pull the crank · free'}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            className="arena-cta w-full rounded-2xl px-8 py-4 text-lg font-black uppercase tracking-wide"
          >
            Claim my {picks.length} free entries
          </button>
        )}
        {picks.length > 0 && phase === 'won' ? (
          <button type="button" onClick={pull} className="mt-3 text-sm font-semibold text-white/60 underline-offset-4 hover:text-white hover:underline">
            Not feeling these? Pull again
          </button>
        ) : null}
        <p className="mt-3 text-xs text-white/50">No purchase necessary. Free contests only.</p>
      </div>

      {/* Results */}
      {picks.length > 0 && phase !== 'done' ? (
        <div className="mx-auto mt-10 max-w-2xl">
          <h2 id="crank-results" className="scroll-mt-4 text-center text-2xl font-black text-white">Your {picks.length} free contests</h2>
          <p className="mt-1 text-center text-sm text-white/60">First round is free. We fill in the entry forms for you.</p>
          <ul className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2">
            {picks.map((p, i) => (
              <li
                key={p.id}
                className="crank-pop flex min-w-0 items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5"
                style={{ animationDelay: `${i * 60}ms` }}
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/[0.06] text-volt" aria-hidden>
                  <PrizeIcon kind={p.kind} className="h-[18px] w-[18px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-white">{p.prize}</span>
                  <span className="block truncate text-xs text-white/50">
                    {p.host}
                    {p.closesInDays != null ? ` · closes in ${p.closesInDays}d` : ''}
                  </span>
                </span>
              </li>
            ))}
          </ul>

          {/* Claim form + upgrade nudge */}
          <div ref={formRef} className="mt-8 scroll-mt-4 rounded-3xl border border-white/10 bg-white/[0.04] p-5 sm:p-6">
            <h3 className="text-lg font-black text-white">Claim your free entries</h3>
            <p className="mb-4 text-sm text-white/60">Just what the entry forms ask for.</p>
            <form onSubmit={claim} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Full name" value={form.name} onChange={(v) => set('name', v)} auto="name" />
                <Field label="Email" type="email" value={form.email} onChange={(v) => set('email', v)} auto="email" />
                <Field label="City" value={form.city} onChange={(v) => set('city', v)} auto="address-level2" />
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-xs font-medium text-white/80">
                    Province
                    <select
                      value={form.province}
                      onChange={(e) => set('province', e.target.value)}
                      className="arena-input mt-1 w-full rounded-xl px-3 py-2.5 text-sm"
                    >
                      {PROVINCES.map((p) => (
                        <option key={p}>{p}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-xs font-medium text-white/80">
                    Age
                    <select
                      value={form.age_band}
                      onChange={(e) => set('age_band', e.target.value)}
                      className="arena-input mt-1 w-full rounded-xl px-3 py-2.5 text-sm"
                    >
                      {['18-24', '25-34', '35-44', '45-54', '55+'].map((a) => (
                        <option key={a}>{a}</option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>

              <div className="pt-2">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/50">Want us to keep going?</p>
                <div className="grid gap-2 sm:grid-cols-3">
                  <PlanCard
                    active={plan === 'free'}
                    onClick={() => setPlan('free')}
                    title="Free"
                    price="$0"
                    sub="no card, no renewal"
                    points={[`These ${picks.length} contests`, 'One time']}
                  />
                  {(['once', 'year_round'] as const).map((id) => {
                    const p = PAID_PLANS[id]
                    return (
                      <PlanCard
                        key={id}
                        active={plan === id}
                        onClick={() => setPlan(id)}
                        title={p.name}
                        price={`${p.monthly}/mo`}
                        sub={`${p.billed} · renews`}
                        badge={p.badge}
                        points={id === 'once' ? [`Every open contest, about ${allCount}`, ...p.points.slice(1)] : p.points}
                      />
                    )
                  })}
                </div>
                {plan !== 'free' ? (
                  <p className="mt-2 text-[11px] leading-snug text-white/50">
                    {PAID_PLANS[plan].terms} You pay for our time, not better odds.
                  </p>
                ) : null}
              </div>

              <label className="flex cursor-pointer items-start gap-2 text-xs leading-relaxed text-white/60">
                <input
                  type="checkbox"
                  checked={agree}
                  onChange={(e) => setAgree(e.target.checked)}
                  className="mt-0.5 accent-[#C6FF3D]"
                />
                <span>
                  WePrize can enter these free contests in my name and email me about them. Contests stay free; paid
                  plans pay for our time, not better odds. Unsubscribe anytime.
                </span>
              </label>

              {err ? <p className="text-sm text-rose-400">{err}</p> : null}

              <button
                type="submit"
                disabled={phase === 'saving'}
                className="arena-cta w-full rounded-2xl py-4 text-base font-black uppercase tracking-wide disabled:opacity-60"
              >
                {phase === 'saving'
                  ? 'Saving…'
                  : plan === 'free'
                    ? `Enter me in ${picks.length} free`
                    : PAID_PLANS[plan].cta}
              </button>
              <p className="text-center text-[11px] text-white/40">No purchase necessary to enter any contest.</p>
            </form>
          </div>
        </div>
      ) : null}

      {phase === 'done' ? (
        <div className="mx-auto mt-10 max-w-lg rounded-3xl border border-volt/30 bg-white/[0.04] p-6 text-center">
          <CircleCheck className="mx-auto h-10 w-10 text-volt" strokeWidth={1.75} aria-hidden="true" />
          <h2 className="mt-2 text-2xl font-black text-white">
            {already ? 'Your free round is already claimed' : "You're in"}
          </h2>
          <p className="mt-2 text-sm text-white/60">
            {already
              ? 'The free first round is one per person. Want us to keep going?'
              : `We'll enter you in your ${picks.length} free contests and email ${form.email} when they're done.`}
          </p>
          {paidNote ? (
            <p className="mt-3 rounded-xl border border-volt/30 bg-volt/10 px-3 py-2 text-sm text-white" role="status">
              {paidNote}
            </p>
          ) : null}
          <div className="mt-5 grid gap-2">
            {(['once', 'year_round'] as const).map((id, i) => {
              const p = PAID_PLANS[id]
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => upgrade(id)}
                  className={
                    i === 0
                      ? 'arena-cta rounded-2xl px-3 py-3 text-sm font-black'
                      : 'rounded-2xl border border-white/15 px-3 py-3 text-sm font-semibold text-white hover:border-white/40'
                  }
                >
                  {p.name} · {p.monthly}/mo
                  <span className="block text-[11px] font-medium opacity-70">{p.billed}, renews, cancel anytime</span>
                </button>
              )
            })}
          </div>
          <p className="mt-3 text-[11px] text-white/40">Paid plans pay for our time, not better odds. No purchase necessary to enter any contest.</p>
        </div>
      ) : null}
    </div>
  )
}

const CATEGORY_TICKER = ['Wellness & spa days', 'Fitness gear', 'Sleep & recovery', 'Healthy food boxes', 'Getaways', 'Gift cards']

/** Ticker = prize categories + real queued free prizes (no fake winners, no stats). */
function tickerItems(pool: Parameters<typeof drawCrank>[0]): string[] {
  const real = drawCrank(pool, 10).map((p) => p.prize)
  const out: string[] = []
  for (let i = 0; i < Math.max(real.length, CATEGORY_TICKER.length); i++) {
    if (CATEGORY_TICKER[i]) out.push(CATEGORY_TICKER[i])
    if (real[i]) out.push(real[i])
  }
  return out
}

function buzz(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* no haptics */
  }
}

/** Personal daily streak, stored on this device only. */
function bumpStreak(): number {
  try {
    const today = new Date().toLocaleDateString('en-CA')
    const y = new Date(Date.now() - 864e5).toLocaleDateString('en-CA')
    const raw = JSON.parse(localStorage.getItem('wp_streak') || '{}') as { last?: string; n?: number }
    if (raw.last === today) return raw.n || 1
    const n = raw.last === y ? (raw.n || 0) + 1 : 1
    localStorage.setItem('wp_streak', JSON.stringify({ last: today, n }))
    return n
  } catch {
    return 1
  }
}

function readStreak(): number {
  try {
    const raw = JSON.parse(localStorage.getItem('wp_streak') || '{}') as { last?: string; n?: number }
    const today = new Date().toLocaleDateString('en-CA')
    const y = new Date(Date.now() - 864e5).toLocaleDateString('en-CA')
    return raw.last === today || raw.last === y ? raw.n || 0 : 0
  } catch {
    return 0
  }
}

function Field(props: {
  label: string
  value: string
  onChange: (v: string) => void
  type?: string
  auto?: string
}) {
  return (
    <label className="block text-xs font-medium text-white/80">
      {props.label}
      <input
        type={props.type || 'text'}
        value={props.value}
        autoComplete={props.auto}
        onChange={(e) => props.onChange(e.target.value)}
        className="arena-input mt-1 w-full rounded-xl px-3 py-2.5 text-sm"
      />
    </label>
  )
}

function PlanCard(props: {
  active: boolean
  onClick: () => void
  title: string
  price: string
  sub: string
  points: string[]
  badge?: string
}) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      aria-pressed={props.active}
      className={`relative min-w-0 rounded-2xl border p-3 text-left transition ${
        props.active ? 'border-volt bg-volt/10 ring-2 ring-volt/30' : 'border-white/10 hover:border-white/30'
      }`}
    >
      {props.badge ? (
        <span className="absolute -top-2 right-2 rounded-full bg-volt px-2 py-0.5 text-[10px] font-bold text-black">
          {props.badge}
        </span>
      ) : null}
      <span className="block text-xs font-semibold text-white/50">{props.title}</span>
      <span className="block text-xl font-extrabold text-white tabular">{props.price}</span>
      <span className="block text-[11px] leading-snug text-white/50">{props.sub}</span>
      <ul className="mt-2 space-y-1 text-xs leading-snug text-white/70">
        {props.points.map((t) => (
          <li key={t} className="flex gap-1.5">
            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-volt" aria-hidden />
            <span className="min-w-0">{t}</span>
          </li>
        ))}
      </ul>
    </button>
  )
}

function checkoutMessage(ex: unknown): string {
  const d = (ex as { detail?: { error?: string } })?.detail
  if (d?.error === 'paid_not_open') {
    return "Paid plans aren't open yet, so nothing was charged. Your free round is saved and we'll email you when they open."
  }
  return 'We could not start checkout, so nothing was charged. Try again in a minute.'
}
