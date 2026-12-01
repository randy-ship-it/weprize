import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import data from '../data/spinPool.json'
import { PrizeIcon, REEL_KINDS, asKind, type PrizeKind } from './PrizeIcon'

type Entry = { l: string; v: number; n: number; e: number; p: number; c: string }
type Pack = { id: string; name: string; price: string; entries: number; note: string; ev: number; pAny: number; pBig: number }
type Win = { l: string; v: number; c: string }
type Result = { total: number; wins: Win[]; batch?: number }

const POOL = data.pool as Entry[]
const PACKS = data.packs as Pack[]
const SYMBOLS: PrizeKind[] = REEL_KINDS

const money = (n: number) => '$' + Math.round(n).toLocaleString('en-CA')
const oneIn = (p: number) => (p > 0 ? `1 in ${Math.max(1, Math.round(1 / p)).toLocaleString('en-CA')}` : '-')

/** One pack: K distinct contests drawn from the pool, each entry wins independently with its estimated chance. */
function runPack(k: number): Result {
  const idx = POOL.map((_, i) => i)
  const wins: Win[] = []
  const K = Math.min(k, idx.length)
  for (let j = 0; j < K; j++) {
    const r = j + Math.floor(Math.random() * (idx.length - j))
    ;[idx[j], idx[r]] = [idx[r], idx[j]]
    const c = POOL[idx[j]]
    if (Math.random() < c.p) wins.push({ l: c.l, v: c.v, c: c.c })
  }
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
  const [history, setHistory] = useState<number[]>([])
  const timers = useRef<number[]>([])

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), [])

  const biggest = useMemo(() => [...POOL].sort((a, b) => b.v - a.v).slice(0, 1)[0], [])
  const topWellness = useMemo(() => {
    const hw = POOL.filter((x) => x.c === 'wellness').sort((a, b) => b.v - a.v)
    const core = hw.filter((x) => /sauna|fitness|yoga|massage|retreat|blender|vitamin|jamieson|peloton|ski/i.test(x.l))
    const seen = new Set<string>()
    return [...core, ...hw].filter((x) => {
      const k = x.l.toLowerCase().replace(/[^a-z]/g, '').slice(0, 10)
      if (seen.has(k) || /auto spa/i.test(x.l)) return false
      seen.add(k)
      return true
    }).slice(0, 3)
  }, [])

  function record(results: Result[]) {
    setTally((t) => ({
      spins: t.spins + results.length,
      winners: t.winners + results.filter((r) => r.total > 0).length,
      total: t.total + results.reduce((a, r) => a + r.total, 0),
      best: Math.max(t.best, ...results.map((r) => r.total)),
    }))
    setHistory((h) => [...results.map((r) => r.total).reverse(), ...h].slice(0, 14))
  }

  function countUp(to: number) {
    if (to <= 0) return setShown(0)
    const start = performance.now()
    const dur = Math.min(1600, 500 + Math.log10(to + 1) * 280)
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / dur)
      setShown(to * (1 - Math.pow(1 - k, 3)))
      if (k < 1) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }

  function spin() {
    if (spinning) return
    const res = runPack(pack.entries)
    setSpinning(true)
    setResult(null)
    setShown(0)
    buzz(25)
    const stopped = [false, false, false]
    const finals = res.total > 0 ? Array<PrizeKind>(3).fill(asKind(res.wins[0].c)) : pickMiss()
    const iv = window.setInterval(() => {
      setReels((r) => r.map((v, j) => (stopped[j] ? v : SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)])))
    }, 65)
    ;[700, 1050, 1400].forEach((ms, i) => {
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
    const results = Array.from({ length: 100 }, () => runPack(pack.entries))
    const best = results.reduce((a, r) => (r.total > a.total ? r : a), results[0])
    record(results)
    const winners = results.filter((r) => r.total > 0).length
    setResult({ total: best.total, wins: best.wins, batch: winners })
    setReels(best.total > 0 ? Array<PrizeKind>(3).fill(asKind(best.wins[0].c)) : pickMiss())
    countUp(best.total)
    buzz(20)
  }

  const batch = result?.batch

  return (
    <div data-testid="spin-machine" className={`arena-machine relative min-w-0 rounded-3xl p-4 sm:p-6 ${spinning ? 'is-spinning' : result && result.total > 0 ? 'is-won' : ''}`}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
        <p className="min-w-0 text-xs font-bold uppercase tracking-widest text-volt">Spin a pack · simulation</p>
        <p className="shrink-0 text-[11px] text-white/50">estimated odds</p>
      </div>

      <div role="tablist" aria-label="Choose a pack" className="grid grid-cols-3 gap-1.5 sm:gap-2">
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
            className={`min-w-0 rounded-2xl border px-2 py-2.5 text-left sm:px-2.5 transition ${
              p.id === packId ? 'border-volt bg-volt/10 text-white' : 'border-white/10 bg-white/5 text-white/70 hover:border-white/30'
            }`}
          >
            <span className="block truncate text-[13px] font-bold sm:text-sm">{p.name}</span>
            <PriceTag price={p.price} />
            <span className="block text-[11px] leading-tight text-white/60">{p.entries} free contests</span>
          </button>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-3" aria-hidden="true">
        {reels.map((s, i) => (
          <div key={i} className="arena-reel flex h-20 items-center justify-center rounded-2xl text-volt sm:h-24">
            <span className={spinning ? 'opacity-70 blur-[1px]' : ''}>
              <PrizeIcon kind={s} className="h-10 w-10 sm:h-12 sm:w-12" />
            </span>
          </div>
        ))}
      </div>

      <div className="mt-4 flex min-h-[124px] min-w-0 flex-col items-center justify-start text-center" aria-live="polite" data-testid="spin-result">
        {result ? (
          result.total > 0 ? (
            <>
              <p className="text-xs font-bold uppercase tracking-widest text-volt">
                {batch !== undefined ? `Best of 100 packs · ${batch} won something` : 'This pack would have won'}
              </p>
              <p className={BIG + ' text-white'}>{money(shown)}</p>
              <p className="mt-1 flex max-w-full min-w-0 items-start justify-center gap-1.5 px-2 text-sm text-white/80">
                <PrizeIcon kind={result.wins[0].c} className="mt-0.5 h-4 w-4 shrink-0 text-volt" />
                <span className="line-clamp-2 min-w-0 break-words">{result.wins.slice(0, 2).map((w) => w.l).join(' + ')}</span>
              </p>
            </>
          ) : (
            <>
              <p className="text-xs font-bold uppercase tracking-widest text-white/50">
                {batch !== undefined ? '100 packs · no wins this time' : 'No win this pack'}
              </p>
              <p className={BIG + ' text-white/90'}>$0</p>
              <p className="mt-1 max-w-full px-2 text-sm text-white/60">That&apos;s most spins. Volume is the game. Spin again.</p>
            </>
          )
        ) : (
          <>
            <p className="text-xs font-bold uppercase tracking-widest text-white/50">What would {pack.entries} entries have won?</p>
            <p className={BIG + ' text-white/90'}>{spinning ? '…' : '?'}</p>
            <p className="mt-1 line-clamp-2 max-w-full break-words px-2 text-sm text-white/60">Biggest prize in the mix: {biggest ? `${biggest.l} (${money(biggest.v)})` : ''}</p>
          </>
        )}
      </div>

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

      <dl className="mt-4 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
        <Stat k="Your spins" v={tally.spins.toLocaleString('en-CA')} />
        <Stat k="Packs that won" v={tally.spins ? `${tally.winners} (${((tally.winners / tally.spins) * 100).toFixed(1)}%)` : '-'} />
        <Stat k="Would've won" v={money(tally.total)} hi={tally.total > 0} />
        <Stat k="Best pack" v={money(tally.best)} />
      </dl>
      {history.length ? (
        <div className="mt-2 flex max-h-[22px] flex-wrap justify-center gap-1 overflow-hidden" aria-label="Recent spins">
          {history.map((h, i) => (
            <span key={i} className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${h > 0 ? 'bg-volt text-arena' : 'bg-white/10 text-white/50'}`}>
              {h > 0 ? money(h) : '$0'}
            </span>
          ))}
        </div>
      ) : null}

      <div className="mt-4 min-w-0 break-words rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-white/80">
        <p>
          <b className="text-white">{pack.name} by the numbers:</b> expected prize value <b className="text-volt">${pack.ev.toFixed(2)}</b> per pack ·
          chance of winning something <b className="text-volt">{(pack.pAny * 100).toFixed(1)}%</b> ({oneIn(pack.pAny)}) · {pack.note}. All estimated.
        </p>
        {topWellness.length ? (
          <p className="mt-1 line-clamp-2 text-xs text-white/60">Wellness prizes in the mix: {topWellness.map((w) => w.l).join(' · ')}</p>
        ) : null}
      </div>

      <div className="mt-4 space-y-1 text-sm text-white/80">
        <p className="font-bold text-white">How this is real</p>
        <p>1. Every free contest is a tiny chance. Enter a lot of them and those chances add up.</p>
        <p>2. Our bots do the applying, so you get the volume without the hours of form-filling.</p>
        <p>3. The spin is expected-value maths: real prizes from {POOL.length} contests we entered, times estimated odds.</p>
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
        Simulation only, based on estimated odds. Not a guarantee or prediction of any result. Prize values come from official rules of {POOL.length} free
        contests our bots entered (Sep to Nov 2026). Brands don&apos;t publish entrant counts, so we assume a conservative 5,000 to 300,000 entrants per
        contest. Contests are free, no purchase necessary. You pay WePrize for the entry service, not for a chance to win. Skill-testing question may
        apply. <Link to="/methodology" className="underline">Methodology</Link>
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

const BIG = 'max-w-full truncate text-[clamp(2.5rem,13vw,3.75rem)] font-black leading-tight tabular-nums'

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
