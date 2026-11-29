import { JackpotCrank } from '../components/JackpotCrank'
import ShareBar from '../components/ShareBar'

/** Public home: dark crank arena, real free contests, one CTA, one upgrade nudge. */
export function Home() {
  return (
    <div className="-mx-4 -my-8 sm:mx-0 sm:my-0">
      <section className="arena overflow-hidden px-4 pb-10 pt-8 text-white sm:rounded-[32px] sm:px-8 sm:pt-10">
        <div className="mx-auto max-w-3xl">
          <div className="mb-6 text-center">
            <p className="mb-3 inline-block rounded-full border border-volt/30 bg-volt/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-volt">
              Free contests · No purchase necessary
            </p>
            <h1 className="text-4xl font-black tracking-tight sm:text-6xl">
              Pull the crank.
              <br />
              <span className="bg-gradient-to-r from-volt to-[#7C5CFF] bg-clip-text text-transparent">Win free stuff.</span>
            </h1>
            <p className="mx-auto mt-3 max-w-md text-base text-white/70 sm:text-lg">
              We match you with legit free Canadian contests and fill in the entry forms. Your first round is on us.
            </p>
            <p className="mt-2 text-sm font-semibold text-white/90">All the thrill, none of the bet.</p>
          </div>
          <JackpotCrank />
        </div>
      </section>
      <div className="mx-auto max-w-3xl px-4 sm:px-0">
        <ShareBar />
        <a href="/spamfun" className="mt-8 block rounded-2xl border border-navy-950/10 bg-white p-5 text-left hover:border-teal-600">
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">Community project · We take spam seriously</p>
          <p className="mt-1 text-lg font-bold text-navy-950">Spam Fun: help our members beat spam calls</p>
          <p className="mt-1 text-sm text-slate-600">WePrize helps you enter legit free contests, with no robocalls and no mass texts. So we built an automated assistant that wastes spam callers&apos; time instead of yours.</p>
        </a>
      </div>
    </div>
  )
}
