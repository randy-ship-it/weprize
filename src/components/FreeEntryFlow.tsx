import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { CircleCheck } from 'lucide-react'
import seed from '../data/contests.json'
import type { Contest } from '../types/contest'
import { crankPool } from '../lib/crankPicks'
import { daysLeft } from '../lib/filters'
import { sponsorOf, sponsorRulesUrl } from '../lib/contestMeta'
import { getAttribution, track } from '../lib/track'
import { RulesLinks } from './RulesLinks'
import { ELIGIBILITY } from '../lib/org'
import { SurveyPrompt } from './SurveyPrompt'

export const FREE_ENTRY_CONSENT_TEXT =
  'I agree that WePrize may use my email to enter me in this free contest and email me about my entry. I can withdraw at any time at hello@weprize.net or with the unsubscribe link in any email.'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** Five featured free contests: open, free, Canada-eligible, biggest prize first, one per sponsor. */
function featured(n = 5): Contest[] {
  const seen = new Set<string>()
  const out: Contest[] = []
  const pool = crankPool(seed as Contest[]).sort((a, b) => (b.prize_pool_cad || 0) - (a.prize_pool_cad || 0))
  for (const c of pool) {
    const s = sponsorOf(c)
    if (seen.has(s)) continue
    seen.add(s)
    out.push(c)
    if (out.length >= n) break
  }
  return out
}

/** Free entry: email, unticked consent, pick one featured contest, confirmation. No account, no card. */
export function FreeEntryFlow({ id = 'free', heading = 'Enter free now' }: { id?: string; heading?: string }) {
  const [step, setStep] = useState<'email' | 'pick' | 'done'>('email')
  const [email, setEmail] = useState('')
  const [agree, setAgree] = useState(false)
  const [hp, setHp] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [chosen, setChosen] = useState<Contest | null>(null)
  const list = useMemo(() => featured(), [])
  const started = useMemo(() => ({ v: false }), [])

  function begin() {
    if (!started.v) {
      started.v = true
      track('free_entry_start')
    }
  }

  function toPick(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    if (!EMAIL_RE.test(email.trim())) return setErr('That email looks off.')
    if (!agree) return setErr('Tick the box so we can enter you.')
    begin()
    setStep('pick')
  }

  async function enter(c: Contest) {
    setErr(null)
    setBusy(c.slug)
    track('free_entry_submit', { contest: c.slug })
    try {
      const res = await fetch('/api/free-entry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          consent: true,
          hp,
          contest_slug: c.slug,
          contest_name: c.name,
          sponsor: sponsorOf(c),
          rules_url: sponsorRulesUrl(c),
          attr: getAttribution(),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message || 'Could not save that. Try again in a minute.')
      if (!data.existing) track('signup')
      track('contest_entry', { contest: c.slug })
      setChosen(c)
      setStep('done')
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Could not save that. Try again in a minute.')
    } finally {
      setBusy(null)
    }
  }

  const input = 'w-full rounded-xl border border-navy-950/15 bg-white px-3 py-3 text-base outline-none focus:border-teal-600'

  return (
    <section id={id} className="scroll-mt-16 border-t border-[#E6E9EE] py-12 sm:py-16" aria-labelledby={`${id}-h`}>
      <div className="mx-auto max-w-[1100px] px-4">
        <div className="max-w-xl">
          <h2 id={`${id}-h`} className="text-3xl font-extrabold tracking-tight text-navy-950 sm:text-4xl">{heading}</h2>
          <p className="mt-2 text-base text-slate-600">Pick a free contest. No account. No card. No purchase necessary.</p>
          <p className="mt-1 text-sm text-slate-500" data-testid="eligibility">{ELIGIBILITY}</p>

          {step === 'email' ? (
            <form onSubmit={toPick} className="mt-6 space-y-3" noValidate>
              <label className="block text-sm font-medium text-slate-700">
                Your email
                <input
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={email}
                  onFocus={begin}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className={`mt-1 ${input}`}
                />
              </label>
              <input type="text" name="company_site" tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} className="hidden" aria-hidden="true" />
              <label className="flex cursor-pointer items-start gap-2 text-xs leading-relaxed text-slate-600">
                <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[#0A7C5A]" />
                <span>
                  {FREE_ENTRY_CONSENT_TEXT} See the <Link to="/privacy" className="underline">privacy policy</Link>.
                </span>
              </label>
              {err ? <p className="text-sm text-rose-600" role="alert">{err}</p> : null}
              <button type="submit" className="btn-primary w-full px-6 py-3.5 text-base sm:w-auto" data-testid="free-continue">
                Continue
              </button>
              <RulesLinks />
            </form>
          ) : null}

          {step === 'pick' ? (
            <div className="mt-6">
              <p className="text-sm font-semibold text-navy-950">Pick one contest to enter</p>
              <ul className="mt-3 space-y-3">
                {list.map((c) => {
                  const left = daysLeft(c.close_at_et)
                  return (
                    <li key={c.slug} className="rounded-2xl border border-[#E6E9EE] bg-white p-4">
                      <p className="text-sm font-semibold leading-snug text-navy-950">{c.name}</p>
                      <p className="mt-1 text-sm text-slate-600">{c.prize_text}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        Sponsor: <span className="font-semibold text-navy-950">{sponsorOf(c)}</span>
                        {left != null && left >= 0 ? ` · ${left}d left` : ''}
                      </p>
                      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
                        <button type="button" onClick={() => enter(c)} disabled={busy !== null} className="btn-primary px-5 py-3 text-sm disabled:opacity-60" data-testid="free-enter">
                          {busy === c.slug ? 'Saving…' : 'Enter free now'}
                        </button>
                        <RulesLinks sponsorRules={sponsorRulesUrl(c)} sponsor={sponsorOf(c)} />
                      </div>
                    </li>
                  )
                })}
              </ul>
              {err ? <p className="mt-3 text-sm text-rose-600" role="alert">{err}</p> : null}
              <button type="button" onClick={() => setStep('email')} className="mt-3 text-sm font-semibold text-slate-600 underline-offset-4 hover:underline">
                Change email
              </button>
            </div>
          ) : null}

          {step === 'done' && chosen ? (
            <div className="mt-6 space-y-4">
              <div className="rounded-2xl border border-teal-600 bg-white p-5 text-center sm:text-left">
                <CircleCheck className="mx-auto h-9 w-9 text-teal-600 sm:mx-0" strokeWidth={1.75} aria-hidden="true" />
                <h3 className="mt-2 text-xl font-bold text-navy-950">Entry request saved</h3>
                <p className="mt-1 text-sm text-slate-600">
                  {chosen.name}, sponsored by {sponsorOf(chosen)}. We saved it for {email.trim().toLowerCase()}.
                </p>
                <h4 className="mt-4 text-sm font-bold text-navy-950">Next steps</h4>
                <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm text-slate-600">
                  <li>We enter you where the sponsor&apos;s rules allow and email {email.trim().toLowerCase()} about it.</li>
                  <li>If the sponsor asks you to confirm by email or code, only you can do that step.</li>
                  <li>Winners are chosen by the sponsor under their rules. We cannot influence who wins.</li>
                </ol>
                <RulesLinks sponsorRules={sponsorRulesUrl(chosen)} sponsor={sponsorOf(chosen)} className="mt-3" />
                <div className="mt-4 flex flex-wrap justify-center gap-3 sm:justify-start">
                  <button type="button" onClick={() => { setChosen(null); setStep('pick') }} className="btn-ghost px-4 py-2.5 text-sm text-navy-950">Enter another</button>
                  <Link to="/contests" className="btn-ghost px-4 py-2.5 text-sm text-navy-950">Browse all contests</Link>
                </div>
              </div>
              <SurveyPrompt email={email.trim().toLowerCase()} />
            </div>
          ) : null}
        </div>
      </div>
    </section>
  )
}
