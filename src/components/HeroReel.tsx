import { useEffect, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'

/** Our bots entering real contests. Poster first; the video loads only near the viewport, muted, looping, inline. */
export function HeroReel() {
  const box = useRef<HTMLDivElement>(null)
  const vid = useRef<HTMLVideoElement>(null)
  const [load, setLoad] = useState(false)
  const [playing, setPlaying] = useState(false)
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
      { rootMargin: '200px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [reduce])

  function toggle() {
    const v = vid.current
    if (!v) return setLoad(true)
    if (v.paused) void v.play().catch(() => {})
    else v.pause()
  }

  return (
    <figure ref={box} className="relative mx-auto w-[min(62vw,240px)] shrink-0 lg:w-[260px]" data-testid="hero-reel">
      <div className="aspect-[9/16] overflow-hidden rounded-[28px] border border-[#E6E9EE] bg-[#14102e]">
        {load ? (
          <video
            ref={vid}
            className="block h-full w-full object-cover"
            src="/home/reel-bg.mp4"
            poster="/home/reel-poster.jpg"
            muted
            loop
            autoPlay
            playsInline
            preload="metadata"
            aria-label="WePrize entering real free contests"
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
          />
        ) : (
          <img src="/home/reel-poster.jpg" alt="WePrize entering real free contests" width={540} height={960} loading="lazy" decoding="async" className="block h-full w-full object-cover" />
        )}
      </div>
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? 'Pause video' : 'Play video'}
        className="absolute bottom-3 right-3 grid h-9 w-9 place-items-center rounded-full bg-white/95 text-navy-950 shadow-sm"
      >
        {playing ? <Pause className="h-4 w-4" strokeWidth={2} aria-hidden="true" /> : <Play className="h-4 w-4" strokeWidth={2} aria-hidden="true" />}
      </button>
      <figcaption className="mt-2 text-center text-xs text-slate-500">A look at us entering real contests.</figcaption>
    </figure>
  )
}
