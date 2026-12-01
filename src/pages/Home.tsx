import { JackpotCrank } from '../components/JackpotCrank'
import { SpinSim } from '../components/SpinSim'
import ShareBar from '../components/ShareBar'

/** Public home: reel-backed hero, "spin a pack" simulator, free crank, share. */
export function Home() {
  return (
    <div className="-mx-4 -my-8 sm:mx-0 sm:my-0">
      <section className="arena relative overflow-hidden px-4 pb-10 pt-8 text-white sm:rounded-[32px] sm:px-8 sm:pt-12">
        <video
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-45 lg:opacity-25 lg:blur-sm"
          src="/home/reel-bg.mp4"
          poster="/home/reel-poster.jpg"
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          aria-hidden="true"
          data-testid="hero-video"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-arena/70 via-arena/80 to-arena" aria-hidden="true" />
        <div className="relative mx-auto max-w-5xl">
          <div className="grid items-center gap-8 lg:grid-cols-[1fr_260px]">
            <div className="min-w-0 text-center lg:text-left">
              <p className="mb-3 inline-block max-w-full rounded-full border border-volt/30 bg-volt/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-volt">
                Free contests · No purchase · Zero bets
              </p>
              <h1 className="text-[clamp(2.5rem,11vw,4.5rem)] font-black leading-[1.05] tracking-tight">
                <span className="block text-balance">Don&apos;t play the odds.</span>
                <span className="block text-balance bg-gradient-to-r from-volt to-[#7C5CFF] bg-clip-text text-transparent">Be the house.</span>
              </h1>
              <p className="mx-auto mt-4 max-w-lg text-lg text-white/80 lg:mx-0">
                Our bots enter free contests for you by the dozen. Spa days, fitness gear, trips and cash.
              </p>
            </div>
            <div className="mx-auto hidden w-[240px] overflow-hidden rounded-[36px] border-4 border-white/15 shadow-2xl shadow-[#7C5CFF]/40 lg:block">
              <video
                className="block aspect-[9/16] w-full object-cover"
                src="/home/reel-bg.mp4"
                poster="/home/reel-poster.jpg"
                autoPlay
                muted
                loop
                playsInline
                aria-label="Our bots entering real contests"
              />
            </div>
          </div>
          <div className="mx-auto mt-8 max-w-3xl">
            <SpinSim />
          </div>
        </div>
      </section>

      <section id="free" className="arena mt-6 overflow-hidden px-4 pb-10 pt-8 text-white sm:rounded-[32px] sm:px-8">
        <div className="mx-auto max-w-3xl">
          <h2 className="mb-4 text-balance text-center text-3xl font-black tracking-tight">Start free. Pull the crank.</h2>
          <JackpotCrank />
        </div>
      </section>

      <div className="mx-auto max-w-3xl px-4 sm:px-0">
        <ShareBar />
      </div>
    </div>
  )
}
