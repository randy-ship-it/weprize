import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import data from '../data/spinPool.json'
import { PrizeIcon, REEL_KINDS, asKind, type PrizeKind } from './PrizeIcon'

type Entry = { l: string; v: number; p: number; c: string }
type Pack = {
  id: string
  name: string
  price: string
  entries: number
  days: number
  note: string
  contests: number
  prizePool: number
  mean: number
  median: number
  top25: number
  top10: number
  top5: number
  pAny: number
  buckets: Record<string, number>
  pool: Entry[]
}
type Win = { l: string; v: number; c: string }
type Result = { total: number; wins: Win[]; batch?: number }

const PACKS = data.packs as Pack[]
/** Annual billing behind each monthly price. Mirror of src/data/plans.ts. */
const BILLED: Record<string, string> = { once: '$96', year_round: '$192' }
const SYMBOLS: PrizeKind[] = REEL_KINDS

const money = (n: number) => '$' + Math.round(n).toLocaleString('en-CA')
const short = (n: number) => (n >= 1000 ? `$${n / 1000}K` : `$${n}`)
const oneIn = (p: number) => (p > 0 ? `1 in ${Math.max(1, Math.round(1 / p)).toLocaleString('en-CA')}` : '-')

/** One pack: every contest in the pack's best-first set wins at most once, with its estimated chance over its entries. */
function runPack(pool: Entry[]): Result {
  const wins: Win[] = []
  for (const c of pool) if (Math.random() < c.p) wins.push({ l: c.l, v: c.v, c: c.c })
  wins.sort((a, b) => b.v - a.v)
  return { total: wins.reduce((a, w) => a + w.v, 0), wins }
}

function buzz(p: number | number[]) {
  try {
    navigator.vibrate?.(p)
  } catch {
    /* no haptics */
  }
}

export function SpinSim() {
  const [packId, setPackId] = useState('once')
  const pack = PACKS.find((p) => p.id === packId) || PACKS[0]
  const [spinning, setSpinning] = useState(false)
  const [reels, setReels] = useState<PrizeKind[]>(['wellness', 'top', 'trip'])
  const [result, setResult] = useState<Result | null>(null)
  const [shown, setShown] = useState(0)
  const [tally, setTally] = useState({ spins: 0, winners: 0, total: 0, best: 0 })
  const timers = useRef<number[]>([])

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), [])

  const buckets = [100, 1000, 10000, 50000, 100000]
    .map((b) => ({ b, n: pack.buckets[String(b)] || 0 }))
    .filter((x) => x.n > 0)

  function record(results: Result[]) {
    setTally((t) => ({
      spins: t.spins + results.length,
      winners: t.winners + results.filter((r) => r.total > 0).length,
      total: t.total + results.reduce((a, r) => a + r.total, 0),
      best: Math.max(t.best, ...results.map((r) => r.total)),
    }))
  }

  function countUp(to: number) {
    if (to <= 0) return setShown(0)
    const start = performance.now()
    const dur = Math.min(1400, 400 + Math.log10(to + 1) * 250)
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / dur)
      setShown(to * (1 - Math.pow(1 - k, 3)))
      if (k < 1) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }

  function spin() {
    if (spinning) return
    const res = runPack(pack.pool)
    setSpinning(true)
    setResult(null)
    setShown(0)
    buzz(25)
    const stopped = [false, false, false]
    const finals = res.total > 0 ? Array<PrizeKind>(3).fill(asKind(res.wins[0].c)) : pickMiss()
    const iv = window.setInterval(() => {
      setReels((r) => r.map((v, j) => (stopped[j] ? v : SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)])))
    }, 65)
    ;[600, 900, 1200].forEach((ms, i) => {
      timers.current.push(
        window.setTimeout(() => {
          stopped[i] = true
          setReels((r) => r.map((v, j) => (j === i ? finals[i] : v)))
          buzz(i === 2 ? (res.total > 0 ? [40, 60, 90] : 15) : 12)
          if (i === 2) {
            window.clearInterval(iv)
            setSpinning(false)
            setResult(res)
            countUp(res.total)
            record([res])
          }
        }, ms),
      )
    })
  }

  function spin100() {
    if (spinning) return
    const results = Array.from({ length: 100 }, () => runPack(pack.pool))
    const best = results.reduce((a, r) => (r.total > a.total ? r : a), results[0])
    record(results)
    setResult({ total: best.total, wins: best.wins, batch: results.filter((r) => r.total > 0).length })
    setReels(best.total > 0 ? Array<PrizeKind>(3).fill(asKind(best.wins[0].c)) : pickMiss())
    countUp(best.total)
    buzz(20)
  }

  const batch = result?.batch
  const tiers: [string, number][] = [
    ['Top 5% pay out', pack.top5],
    ['Top 10% pay out', pack.top10],
    ['Top 25% pay out', pack.top25],
    ['Median', pack.median],
  ]

  return (
    <div
      data-testid="spin-machine"
      className={`arena-machine relative min-w-0 rounded-3xl p-4 sm:p-6 ${spinning ? 'is-spinning' : result && result.total > 0 ? 'is-won' : ''}`}
    >
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
        <p className="min-w-0 text-xs font-bold uppercase tracking-widest text-volt">Spin a pack · simulation</p>
        <p className="shrink-0 text-[11px] text-white/50">estimated odds</p>
      </div>

      <div role="tablist" aria-label="Choose a pack" className="grid grid-cols-2 gap-1.5 sm:gap-2">
        {PACKS.map((p) => (
          <button
            key={p.id}
            role="tab"
            aria-selected={p.id === packId}
            disabled={spinning}
            onClick={() => {
              setPackId(p.id)
              setResult(null)
              setShown(0)
            }}
            className={`min-w-0 rounded-2xl border px-2 py-2.5 text-left transition sm:px-2.5 ${
              p.id === packId ? 'border-volt bg-volt/10 text-white' : 'border-white/10 bg-white/5 text-white/70 hover:border-white/30'
            }`}
          >
            <span className="block truncate text-[13px] font-bold sm:text-sm">{p.name}</span>
            <PriceTag price={p.price} />
            <span className="block text-[11px] leading-tight text-white/60">billed {BILLED[p.id] || ''} yearly</span>
            <span className="block text-[11px] leading-tight text-white/60">
              {p.entries} entries · {p.days === 7 ? '1 week' : p.days === 21 ? '3 weeks' : '1 month'}
            </span>
          </button>
        ))}
      </div>

      <ul className="mt-3 flex flex-wrap justify-center gap-1.5" aria-label={`Contests in a ${pack.name} pack by prize pool`} data-testid="buckets">
        {buckets.map(({ b, n }) => (
          <li key={b} className="whitespace-nowrap rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-white/80">
            <b className="tabular-nums text-white">{n}</b> contests over {short(b)}
          </li>
        ))}
      </ul>

      <div className="mt-3 grid grid-cols-3 gap-2 sm:gap-3" aria-hidden="true">
        {reels.map((s, i) => (
          <div key={i} className="arena-reel flex h-16 items-center justify-center rounded-2xl text-volt sm:h-20">
            <span className={spinning ? 'opacity-70 blur-[1px]' : ''}>
              <PrizeIcon kind={s} className="h-9 w-9 sm:h-11 sm:w-11" />
            </span>
          </div>
        ))}
      </div>

      <div className="mt-3 min-w-0 text-center" aria-live="polite" data-testid="spin-result">
        {result ? (
          <p className="flex min-w-0 flex-wrap items-baseline justify-center gap-x-2 text-sm text-white/70">
            <span className="text-xs font-bold uppercase tracking-widest">
              {batch !== undefined ? `Best of 100 packs (${batch} won)` : result.total > 0 ? 'This spin won' : 'This spin'}
            </span>
            <span className={`text-2xl font-black tabular-nums ${result.total > 0 ? 'text-volt' : 'text-white'}`}>{money(shown)}</span>
            {result.total > 0 ? <span className="line-clamp-1 min-w-0 max-w-full break-words">{result.wins[0].l}</span> : null}
          </p>
        ) : (
          <p className="text-sm text-white/60">{spinning ? 'Drawing your pack…' : `What would ${pack.entries} entries pay out?`}</p>
        )}
      </div>

      {result ? (
        <dl className="mt-3 space-y-1.5 rounded-2xl border border-white/10 bg-black/30 p-3 sm:p-4" data-testid="tiers">
          {tiers.map(([k, v]) => (
            <div key={k} className="flex min-w-0 items-baseline justify-between gap-3">
              <dt className="min-w-0 truncate text-[clamp(1.05rem,5vw,1.5rem)] font-bold text-white/85">{k}</dt>
              <dd className="shrink-0 text-[clamp(1.35rem,7vw,2rem)] font-black tabular-nums text-white">{money(v)}</dd>
            </div>
          ))}
          <p className="pt-1 text-[11px] text-white/50">Estimates based on prize pools entered, not guarantees.</p>
        </dl>
      ) : null}

      <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
        <button type="button" onClick={spin} disabled={spinning} className="arena-cta min-w-0 rounded-2xl py-4 text-2xl font-black tracking-wide disabled:opacity-70">
          {spinning ? 'SPINNING…' : 'SPIN'}
        </button>
        <button
          type="button"
          onClick={spin100}
          disabled={spinning}
          className="whitespace-nowrap rounded-2xl border border-white/15 bg-white/5 px-3 text-sm font-bold text-white hover:border-volt disabled:opacity-60 sm:px-4"
        >
          Spin ×100
        </button>
      </div>

      {tally.spins ? (
        <dl className="mt-3 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
          <Stat k="Your spins" v={tally.spins.toLocaleString('en-CA')} />
          <Stat k="Packs that won" v={`${tally.winners} (${((tally.winners / tally.spins) * 100).toFixed(1)}%)`} />
          <Stat k="Would've won" v={money(tally.total)} hi={tally.total > 0} />
          <Stat k="Best pack" v={money(tally.best)} />
        </dl>
      ) : null}

      <div className="mt-4 min-w-0 break-words rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-white/80">
        <p>
          <b className="text-white">{pack.name} by the numbers:</b> {pack.note} into {pack.contests} contests with {money(pack.prizePool)} in prize pools ·
          mean estimated prize value <b className="text-volt">${pack.mean.toFixed(2)}</b> per pack · chance of winning something{' '}
          <b className="text-volt">{(pack.pAny * 100).toFixed(1)}%</b> ({oneIn(pack.pAny)}). All estimated.
        </p>
      </div>

      <div className="mt-4 space-y-1 text-sm text-white/80">
        <p className="font-bold text-white">How this is real</p>
        <p>1. Every free contest is a tiny chance. Enter a lot of them and those chances add up.</p>
        <p>2. Our bots pick the best open contests first and re-enter the daily ones, so you get the volume without the form-filling.</p>
        <p>
          3. The spin is expected-value maths: {pack.entries} entries across {pack.contests} real contests, each prize pool counted once, times estimated
          odds.
        </p>
      </div>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <Link to="/pricing" className="arena-cta inline-flex flex-1 items-center justify-center rounded-2xl px-5 py-3.5 text-lg font-black">
          Try it for real →
        </Link>
        <a href="#free" className="inline-flex items-center justify-center rounded-2xl border border-white/15 px-5 py-3.5 text-sm font-bold text-white hover:border-volt">
          Or start free
        </a>
      </div>

      <p className="mt-3 break-words text-[11px] leading-snug text-white/50">
        Simulation only, based on estimated odds. Not a guarantee or prediction of any result. {data.trials.toLocaleString('en-CA')} simulated packs per
        pack size, using open contests from our entry log with prize values from official rules, each prize pool counted once. Brands don&apos;t publish
        entrant counts, so we use mid-range estimates from published giveaway data. Contests are free, no purchase necessary. You pay WePrize for the entry
        service, not for a chance to win. Skill-testing question may apply. <Link to="/methodology" className="underline">Methodology</Link>
      </p>
    </div>
  )
}

function Stat({ k, v, hi }: { k: string; v: string; hi?: boolean }) {
  return (
    <div className="min-w-0 rounded-xl bg-white/5 px-2 py-2">
      <dt className="truncate text-[10px] font-bold uppercase tracking-wider text-white/50">{k}</dt>
      <dd className={`truncate text-[15px] font-black tabular-nums sm:text-base ${hi ? 'text-volt' : 'text-white'}`}>{v}</dd>
    </div>
  )
}

/** "$19.99/mo" -> big amount + small period so it never spills its tile. */
function PriceTag({ price }: { price: string }) {
  const m = price.match(/^(.*?)(\/\w+)?$/)
  return (
    <span className="block whitespace-nowrap font-black tabular-nums">
      <span className="text-[clamp(0.95rem,4.2vw,1.125rem)]">{m?.[1] || price}</span>
      {m?.[2] ? <span className="text-[11px] font-bold text-white/60">{m[2]}</span> : null}
    </span>
  )
}

function pickMiss(): PrizeKind[] {
  const s = [...SYMBOLS].sort(() => Math.random() - 0.5)
  return [s[0], s[1], s[2]]
}
