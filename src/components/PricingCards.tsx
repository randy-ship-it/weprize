import { useState, type FormEvent, type MouseEvent } from 'react'
import { Link } from 'react-router-dom'
import { createCheckout } from '../lib/api'
import { getInboundRef } from '../lib/shareRef'
import { loadPrepayIdentity, savePrepayIdentity } from '../lib/prepayIdentity'
import type { PackId } from '../types/assist'
import { PAID_PLANS, PUBLIC_PAID_PACKS } from '../data/plans'
import { PACKS, chancePct, moneyBig, moneyWhole } from '../lib/ev'

type Props = { autoOkLive: number; teaser?: boolean }

type Plan = {
  name: string
  /** Big price line, monthly equivalent for paid plans. */
  price: string
  /** Small line under the price. */
  billed: string
  points: string[]
  cta: string
  to?: string
  pack?: PackId
  money?: boolean
  soft?: boolean
  terms?: string
  badge?: string
}

const plans = (_n: number): Plan[] => [
  {
    name: 'Free',
    price: '$0',
    billed: 'no card, no renewal',
    points: ['Browse and track the whole board', 'Free does not file contest entries'],
    cta: 'Browse contests',
    to: '/contests',
    soft: true,
  },
  ...PUBLIC_PAID_PACKS.map((id): Plan => {
    const p = PAID_PLANS[id]
    return {
      name: p.name,
      price: `${p.monthly}/mo`,
      billed: `${p.billed} · renews, cancel anytime`,
      points: p.points,
      cta: p.cta,
      pack: id,
      money: true,
      terms: p.terms,
      badge: p.badge,
    }
  }),
]

export function PricingCards({ autoOkLive, teaser: _teaser = false }: Props) {
  const list = plans(autoOkLive)
  const inbound = getInboundRef()
  const [pendingPack, setPendingPack] = useState<PackId | null>(null)
  const [checkoutError, setCheckoutError] = useState<string | null>(null)
  const [busyPack, setBusyPack] = useState<PackId | null>(null)
  const checkoutBusy = busyPack !== null
  const [preEmail, setPreEmail] = useState('')
  const [preName, setPreName] = useState('')

  async function startCheckout(pack: PackId) {
    setBusyPack(pack)
    setCheckoutError(null)
    try {
      const { url } = await createCheckout(pack, inbound, loadPrepayIdentity()?.email)
      if (url) {
        window.location.href = url
        return
      }
      throw new Error('missing_url')
    } catch (err) {
      const detail = (err as { detail?: { message?: string } }).detail
      setCheckoutError(detail?.message || 'Could not start checkout. Nothing has been charged. Try again in a minute.')
    } finally {
      setBusyPack(null)
      setPendingPack(null)
    }
  }

  function onUnlockClick(e: MouseEvent<HTMLButtonElement>, pack: PackId) {
    e.preventDefault()
    if (checkoutBusy) return
    if (loadPrepayIdentity()) {
      void startCheckout(pack)
      return
    }
    setPendingPack(pack)
    setPreEmail('')
    setPreName('')
  }

  function onSavePrepay(e: FormEvent) {
    e.preventDefault()
    if (!pendingPack) return
    const email = preEmail.trim()
    const name = preName.trim()
    if (email.includes('@') && name) {
      savePrepayIdentity(email, name)
    }
    void startCheckout(pendingPack)
  }

  function onSkipPrepay() {
    if (!pendingPack) return
    void startCheckout(pendingPack)
  }

  return (
    <>
      <div className={`grid gap-3 ${list.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3'}`}>
        {list.map((p) => {
          return (
            <div
              key={p.name}
              className={`relative min-w-0 rounded-2xl p-4 sm:p-5 flex flex-col transition hover:-translate-y-0.5 ${
                p.money
                  ? 'card-surface border-teal-600 ring-2 ring-teal-600/30 shadow-md shadow-teal-600/10'
                  : 'card-surface'
              }`}
            >
              {p.badge ? (
                <span className="absolute -top-2 right-3 rounded-full bg-teal-600 px-2 py-0.5 text-[10px] font-bold text-white">
                  {p.badge}
                </span>
              ) : null}
              <p className="section-kicker">{p.name}</p>
              <p className="tabular text-3xl sm:text-4xl font-extrabold text-navy-950 mt-1">{p.price}</p>
              <p className="text-xs text-slate-500 mt-0.5">{p.billed}</p>
              <ul className="mt-3 flex-1 space-y-1.5 text-sm text-slate-700 leading-snug">
                {p.points.map((t) => (
                  <li key={t} className="flex gap-2">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-teal-600" aria-hidden />
                    <span className="min-w-0">{t}</span>
                  </li>
                ))}
              </ul>
              {p.pack && PACKS.find((x) => x.id === p.pack)?.year ? (
                <dl className="mt-3 space-y-1 border-t border-[#E6E9EE] pt-3 text-sm">
                  {(() => {
                    const y = PACKS.find((x) => x.id === p.pack)!.year
                    return (
                      <>
                        <div className="flex justify-between gap-3"><dt className="text-slate-600">$1 pays on average, est.</dt><dd className="tabular font-bold text-teal-600">${y.perDollar.toFixed(2)}</dd></div>
                        <div className="flex justify-between gap-3"><dt className="text-slate-600">Expected per year, est.</dt><dd className="tabular font-bold text-navy-950">{moneyWhole(y.mean)}</dd></div>
                        <div className="flex justify-between gap-3"><dt className="text-slate-600">Chance to win something this year, est.</dt><dd className="tabular font-bold text-navy-950">{chancePct(y.pAny)}</dd></div>
                        <div className="flex justify-between gap-3"><dt className="text-slate-600">Prize pot entered, est.</dt><dd className="tabular font-bold text-navy-950">{moneyBig(y.potEntered)}</dd></div>
                      </>
                    )
                  })()}
                </dl>
              ) : null}
              {p.terms ? <p className="mt-3 text-[11px] leading-snug text-slate-500">{p.terms}</p> : null}
              {p.pack ? (
                <button
                  type="button"
                  disabled={checkoutBusy}
                  onClick={(e) => onUnlockClick(e, p.pack!)}
                  className={`mt-3 inline-flex w-full justify-center items-center px-5 py-4 text-base sm:text-lg font-bold disabled:opacity-60 ${
                    p.money ? 'btn-primary' : 'btn-ghost text-navy-950'
                  }`}
                >
                  {busyPack === p.pack ? 'Starting checkout…' : p.cta}
                </button>
              ) : (
                <Link
                  to={p.to!}
                  className={`mt-3 inline-flex w-full justify-center items-center px-5 py-3 text-sm font-semibold ${
                    p.soft ? 'btn-ghost text-navy-950' : 'btn-primary'
                  }`}
                >
                  {p.cta}
                </Link>
              )}
            </div>
          )
        })}
      </div>
      {checkoutError ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">{checkoutError}</p>
      ) : null}

      {pendingPack ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="prepay-title"
        >
          <div className="card-surface w-full max-w-md space-y-4 rounded-2xl p-5 shadow-xl sm:p-6">
            <p id="prepay-title" className="text-sm font-semibold text-navy-950">
              Optional: save name and email before checkout
            </p>
            <p className="text-xs leading-relaxed text-slate-600">
              Soft step only. You can skip. Full mailing address is collected after payment on your order page (legal
              identity for applies). One personal profile; friends need consent + their identity. Max 10 purchases per
              buyer.
            </p>
            <form onSubmit={onSavePrepay} className="space-y-3">
              <div>
                <label htmlFor="prepay-name" className="text-xs font-medium text-navy-950">
                  Legal name
                </label>
                <input
                  id="prepay-name"
                  type="text"
                  autoComplete="name"
                  value={preName}
                  onChange={(e) => setPreName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
                  placeholder="As on ID / contest forms"
                />
              </div>
              <div>
                <label htmlFor="prepay-email" className="text-xs font-medium text-navy-950">
                  Email
                </label>
                <input
                  id="prepay-email"
                  type="email"
                  autoComplete="email"
                  value={preEmail}
                  onChange={(e) => setPreEmail(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
                  placeholder="Same email you will use at checkout"
                />
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={checkoutBusy}
                  onClick={onSkipPrepay}
                  className="btn-ghost inline-flex justify-center px-4 py-2.5 text-sm text-navy-950 disabled:opacity-60"
                >
                  Skip. Continue to pay
                </button>
                <button
                  type="submit"
                  disabled={checkoutBusy}
                  className="btn-primary inline-flex justify-center px-4 py-2.5 text-sm disabled:opacity-60"
                >
                  {checkoutBusy ? 'Starting checkout…' : 'Save & continue'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  )
}
