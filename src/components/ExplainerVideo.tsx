import { useEffect, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { Link } from 'react-router-dom'
import { usePaidCheckout } from '../lib/track'

const PAID_STEPS: [string, string][] = [
  ['Enter your basics once', 'Name, email, province. That is it.'],
  ['Pick All in', '$8/mo, billed $96 a year.'],
  ['We enter for you', 'Every curated contest we can file automatically, and new ones as they open.'],
  ['The price pays for our work', 'It covers the computing time (tokens) to enter every contest in the background. It does not buy better odds.'],
]

/** Shown while paid checkout is off (WEPRIZE_PAID_CHECKOUT not 1): free entry plus the free founding-member waitlist. */
const FREE_STEPS: [string, string][] = [
  ['Enter your basics once', 'Your email, then pick a free contest. No account, no card.'],
  ['Join the founding-member waitlist', 'Free, no card, no charge. Paid plans are not open yet, and we will email you before they open.'],
  ['We enter for you', 'Your free entry is filed for you, and you get a confirmation.'],
  ['Free means free', 'No purchase necessary. Paying never buys better odds, and we cannot influence who wins.'],
]

/** 9:16 explainer clip. Poster first; the file loads near the viewport, muted, inline, captions are in the video. */
export function ExplainerVideo({ id = 'how', heading = 'How it works' }: { id?: string; heading?: string }) {
  const box = useRef<HTMLDivElement>(null)
  const vid = useRef<HTMLVideoElement>(null)
  const [load, setLoad] = useState(false)
  const [playing, setPlaying] = useState(false)
  const paid = usePaidCheckout()
  const STEPS = paid ? PAID_STEPS : FREE_STEPS
  const reduce = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  useEffect(() => {
    const el = box.current
    if (!el || reduce) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) setLoad(true)
        else vid.current?.pause()
        if (e.isIntersecting && vid.current?.readyState) void vid.current.play().catch(() => {})
      },
      { rootMargin: '150px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [reduce, paid])

  function toggle() {
    const v = vid.current
    if (!v) return setLoad(true)
    if (v.paused) void v.play().catch(() => {})
    else v.pause()
  }

  return (
    <section id={id} className="scroll-mt-16 border-t border-[#E6E9EE] bg-white py-12 sm:py-16" aria-labelledby={`${id}-h`}>
      <div className="mx-auto grid max-w-[1100px] items-center gap-8 px-4 md:grid-cols-[minmax(0,1fr)_260px] md:gap-14">
        <div className="min-w-0">
          <h2 id={`${id}-h`} className="text-3xl font-extrabold tracking-tight text-navy-950 sm:text-4xl">{heading}</h2>
          <ol className="mt-6 space-y-4">
            {STEPS.map(([t, b], i) => (
              <li key={t} className="flex gap-4">
                <span className="tabular grid h-8 w-8 shrink-0 place-items-center rounded-full bg-teal-600 text-sm font-bold text-white">{i + 1}</span>
                <div className="min-w-0">
                  <p className="font-bold text-navy-950">{t}</p>
                  <p className="text-sm text-slate-600">{b}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-5 text-xs text-slate-500">No purchase necessary. Estimates, not guarantees.</p>
        </div>
        {paid ? (
          <figure ref={box} className="relative mx-auto w-[min(62vw,240px)] shrink-0 md:w-[260px]" data-testid="explainer-video">
            <div className="aspect-[9/16] overflow-hidden rounded-[28px] border border-[#E6E9EE] bg-white">
              {load ? (
                <video
                  ref={vid}
                  className="block h-full w-full object-cover"
                  poster="/explainer/how-it-works-poster.jpg"
                  muted
                  loop
                  autoPlay
                  playsInline
                  preload="metadata"
                  aria-label={paid ? 'How WePrize works: enter your basics once, pick All in, we enter every curated contest we can file for you' : 'How WePrize works'}
                  onPlay={() => setPlaying(true)}
                  onPause={() => setPlaying(false)}
                >
                  <source src="/explainer/how-it-works.mp4" type="video/mp4" />
                </video>
              ) : (
                <img src="/explainer/how-it-works-poster.jpg" alt="How WePrize works" width={540} height={960} loading="lazy" decoding="async" className="block h-full w-full object-cover" />
              )}
            </div>
            <button
              type="button"
              onClick={toggle}
              aria-label={playing ? 'Pause video' : 'Play video'}
              className="absolute bottom-3 right-3 grid h-9 w-9 place-items-center rounded-full bg-white/95 text-navy-950 shadow-sm ring-1 ring-[#E6E9EE]"
            >
              {playing ? <Pause className="h-4 w-4" strokeWidth={2} aria-hidden="true" /> : <Play className="h-4 w-4" strokeWidth={2} aria-hidden="true" />}
            </button>
          </figure>
        ) : (
          <WaitlistGraphic />
        )}
      </div>
    </section>
  )
}

/** Shown instead of the explainer video while paid checkout is off. Pure CSS, no photos, no figures. */
function WaitlistGraphic() {
  return (
    <figure
      className="relative mx-auto w-[min(62vw,240px)] shrink-0 md:w-[260px]"
      data-testid="waitlist-graphic"
      aria-label="Founding-member waitlist: free, no card"
    >
      <div className="flex aspect-[9/16] flex-col justify-between overflow-hidden rounded-[28px] border border-[#E6E9EE] bg-gradient-to-b from-teal-50 via-white to-[#F3F5F8] p-5">
        <div>
          <span className="inline-flex rounded-full bg-teal-600 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white">Free to join</span>
          <p className="mt-4 text-2xl font-extrabold leading-tight tracking-tight text-navy-950">Founding-member waitlist</p>
          <p className="mt-2 text-sm text-slate-600">Paid plans are not open yet. Get on the list and we will email you before they open.</p>
        </div>
        <ul className="space-y-2 text-sm font-semibold text-navy-950">
          {['No card', 'No charge', 'Contests stay free'].map((t) => (
            <li key={t} className="flex items-center gap-2">
              <span className="grid h-5 w-5 place-items-center rounded-full bg-teal-600 text-[11px] text-white" aria-hidden="true">
                ✓
              </span>
              {t}
            </li>
          ))}
        </ul>
        <Link to="/pricing#plan" className="btn-primary block px-4 py-3 text-center text-sm">
          Join the waitlist
        </Link>
      </div>
    </figure>
  )
}
