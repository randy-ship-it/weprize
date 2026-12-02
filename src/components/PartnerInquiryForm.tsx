import { useState } from 'react'
import { Check } from 'lucide-react'

const TYPES: [string, string][] = [
  ['charity_nfp', 'Charity or not-for-profit'],
  ['addiction_gambling_support', 'Addiction or gambling support'],
  ['brand_sponsor', 'Brand or sponsor'],
  ['other', 'Other'],
]
const EMPTY = { org_name: '', contact_name: '', email: '', website: '', org_type: '', message: '', consent: false, hp: '' }
const input = 'mt-1 w-full rounded-xl border border-[#D5DBE3] bg-white px-3.5 py-3 text-base text-navy-950 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20'

export function PartnerInquiryForm({ id = 'partner-form' }: { id?: string }) {
  const [f, setF] = useState(EMPTY)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [fieldErr, setFieldErr] = useState<Record<string, string>>({})
  const set = (k: keyof typeof EMPTY, v: string | boolean) => setF((p) => ({ ...p, [k]: v }))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setErr(null)
    setFieldErr({})
    try {
      const res = await fetch('/api/partners', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) })
      const data = await res.json().catch(() => ({}))
      if (res.status === 400 && data.errors) setFieldErr(data.errors)
      else if (!res.ok) setErr(data.message || 'Could not send that. Try again in a minute.')
      else setDone(true)
    } catch {
      setErr('Could not send that. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <div id={id} className="rounded-2xl border border-teal-600 bg-white p-6 text-center" role="status" data-testid="partner-success">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-teal-600 text-white"><Check className="h-6 w-6" strokeWidth={2.5} aria-hidden="true" /></span>
        <p className="mt-3 text-lg font-bold text-navy-950">Thanks. We got it.</p>
        <p className="mt-1 text-sm text-slate-600">We read every note and will reply by email.</p>
      </div>
    )
  }

  const fe = (k: string) => (fieldErr[k] ? <span className="mt-1 block text-xs text-rose-600" role="alert">{fieldErr[k]}</span> : null)
  return (
    <form id={id} onSubmit={submit} noValidate className="rounded-2xl border border-[#E6E9EE] bg-white p-5 sm:p-7" data-testid="partner-form">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-navy-950">Organization name
          <input className={input} value={f.org_name} onChange={(e) => set('org_name', e.target.value)} autoComplete="organization" maxLength={160} required />
          {fe('org_name')}
        </label>
        <label className="block text-sm font-semibold text-navy-950">Contact name
          <input className={input} value={f.contact_name} onChange={(e) => set('contact_name', e.target.value)} autoComplete="name" maxLength={120} required />
          {fe('contact_name')}
        </label>
        <label className="block text-sm font-semibold text-navy-950">Email
          <input className={input} type="email" value={f.email} onChange={(e) => set('email', e.target.value)} autoComplete="email" maxLength={254} required />
          {fe('email')}
        </label>
        <label className="block text-sm font-semibold text-navy-950">Website <span className="font-normal text-slate-500">(optional)</span>
          <input className={input} inputMode="url" value={f.website} onChange={(e) => set('website', e.target.value)} autoComplete="url" maxLength={200} placeholder="example.org" />
          {fe('website')}
        </label>
      </div>
      <label className="mt-4 block text-sm font-semibold text-navy-950">Organization type
        <select className={input} value={f.org_type} onChange={(e) => set('org_type', e.target.value)} required>
          <option value="">Choose one</option>
          {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        {fe('org_type')}
      </label>
      <label className="mt-4 block text-sm font-semibold text-navy-950">How could we work together?
        <textarea className={input} rows={4} value={f.message} onChange={(e) => set('message', e.target.value)} maxLength={2000} required />
        {fe('message')}
      </label>
      {/* Honeypot: hidden from people and assistive tech. */}
      <div aria-hidden="true" style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, overflow: 'hidden' }}>
        <label>Leave this empty<input tabIndex={-1} autoComplete="off" value={f.hp} onChange={(e) => set('hp', e.target.value)} /></label>
      </div>
      <label className="mt-4 flex items-start gap-3 text-sm text-slate-600">
        <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-teal-600" checked={f.consent} onChange={(e) => set('consent', e.target.checked)} />
        <span>I agree WePrize can email me about this inquiry.</span>
      </label>
      {fe('consent')}
      {err ? <p className="mt-3 text-sm text-rose-600" role="alert">{err}</p> : null}
      <button type="submit" disabled={busy} className="btn-primary mt-5 w-full px-6 py-3.5 text-base disabled:opacity-60 sm:w-auto">
        {busy ? 'Sending…' : 'Send'}
      </button>
    </form>
  )
}
