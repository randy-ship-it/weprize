import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getAttribution, track } from '../lib/track'

export const SURVEY_SHARE_CONSENT_TEXT =
  'I agree that WePrize may share my survey answers and email with sponsors and advertisers in these categories: consumer brands, retail, travel, financial services and health and wellness. I can withdraw this at any time at hello@weprize.net.'

const INTERESTS = ['Travel', 'Tech and gadgets', 'Home and garden', 'Food and drink', 'Fitness and wellness', 'Cars', 'Cash and gift cards']
const REGIONS = ['AB', 'BC', 'MB', 'NB', 'NL', 'NS', 'NT', 'NU', 'ON', 'PE', 'QC', 'SK', 'YT', 'US', 'OTHER']
const AGES = ['18-24', '25-34', '35-44', '45-54', '55-64', '65+']
const field = 'mt-1 w-full rounded-xl border border-navy-950/15 bg-white px-3 py-2.5 text-base outline-none focus:border-teal-600'

/** Skippable, shown only after a first entry. Share consent is its own unticked box. */
export function SurveyPrompt({ email }: { email: string }) {
  const [phase, setPhase] = useState<'ask' | 'saving' | 'done' | 'skipped'>('ask')
  const [interests, setInterests] = useState<string[]>([])
  const [region, setRegion] = useState('')
  const [age, setAge] = useState('')
  const [share, setShare] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  if (phase === 'skipped') return null
  if (phase === 'done')
    return (
      <p className="rounded-xl bg-[#F3F5F8] px-4 py-3 text-sm text-navy-950" role="status">
        Thanks. {share ? 'Your answers may be shared as you agreed. You can withdraw at hello@weprize.net.' : 'Your answers stay with WePrize and are not shared.'}
      </p>
    )

  async function save() {
    setErr(null)
    setPhase('saving')
    try {
      const res = await fetch('/api/survey/optin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, interests, region, age_band: age, share_consent: share, attr: getAttribution() }),
      })
      if (!res.ok) throw new Error('save')
      if (share) track('survey_opt_in')
      setPhase('done')
    } catch {
      setErr('Could not save that. Try again, or skip.')
      setPhase('ask')
    }
  }

  return (
    <section aria-labelledby="survey-h" className="rounded-2xl border border-[#E6E9EE] bg-white p-4 text-left sm:p-5">
      <h3 id="survey-h" className="text-base font-bold text-navy-950">Optional: 3 quick questions</h3>
      <p className="mt-1 text-xs text-slate-600">Helps us pick contests that fit you. You can skip this.</p>
      <fieldset className="mt-3">
        <legend className="text-xs font-medium text-slate-600">What are you into?</legend>
        <div className="mt-1 flex flex-wrap gap-2">
          {INTERESTS.map((i) => (
            <label key={i} className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs ${interests.includes(i) ? 'border-teal-600 bg-teal-600/5 text-navy-950' : 'border-[#E6E9EE] text-slate-600'}`}>
              <input type="checkbox" className="sr-only" checked={interests.includes(i)} onChange={() => setInterests((l) => (l.includes(i) ? l.filter((x) => x !== i) : [...l, i]))} />
              {i}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <label className="block text-xs font-medium text-slate-600">
          Province or state
          <select value={region} onChange={(e) => setRegion(e.target.value)} className={field}>
            <option value="">Select</option>
            {REGIONS.map((r) => (
              <option key={r} value={r}>{r === 'US' ? 'United States' : r === 'OTHER' ? 'Other' : r}</option>
            ))}
          </select>
        </label>
        <label className="block text-xs font-medium text-slate-600">
          Age band
          <select value={age} onChange={(e) => setAge(e.target.value)} className={field}>
            <option value="">Select</option>
            {AGES.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
      </div>
      <label className="mt-3 flex cursor-pointer items-start gap-2 text-xs leading-relaxed text-slate-600">
        <input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[#0A7C5A]" />
        <span>
          {SURVEY_SHARE_CONSENT_TEXT} See the <Link to="/privacy" className="underline">privacy policy</Link>.
        </span>
      </label>
      {err ? <p className="mt-2 text-sm text-rose-600" role="alert">{err}</p> : null}
      <div className="mt-3 flex flex-wrap gap-3">
        <button type="button" onClick={save} disabled={phase === 'saving' || (!interests.length && !region && !age)} className="btn-primary px-5 py-2.5 text-sm disabled:opacity-60">
          {phase === 'saving' ? 'Saving…' : 'Save answers'}
        </button>
        <button type="button" onClick={() => setPhase('skipped')} className="px-3 py-2.5 text-sm font-semibold text-slate-600 underline-offset-4 hover:underline">
          Skip
        </button>
      </div>
    </section>
  )
}
