import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { FreeEntryFlow } from '../components/FreeEntryFlow'
import { FOOTER_LINE } from '../lib/org'
import { captureAttribution } from '../lib/track'

/**
 * /fd (webview) and /embed (iframe): light, mobile-first, free entry first. No header nav, no links to other products.
 * Reads src=frontdoorplus, pid, cid and utm_* from the URL (first touch is kept). Both are noindex.
 */
export function Partner({ variant }: { variant: 'fd' | 'embed' }) {
  useEffect(() => {
    captureAttribution()
    const m = document.createElement('meta')
    m.name = 'robots'
    m.content = 'noindex, nofollow'
    document.head.appendChild(m)
    return () => m.remove()
  }, [])
  const target = variant === 'embed' ? '_blank' : undefined
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="border-b border-[#E6E9EE] px-4 py-3">
        <img src="/brand/weprize-logo.svg" alt="WePrize" width={854} height={188} className="h-7 w-auto" />
      </header>
      <main className="flex-1">
        <div className="mx-auto max-w-[1100px] px-4 pt-6">
          <h1 className="text-balance text-3xl font-extrabold leading-tight tracking-tight text-navy-950">Real people, really entered.</h1>
          <p className="mt-2 max-w-xl text-base text-slate-600">
            WePrize enters free Canada and US contests for you, with a real person behind every profile.
          </p>
        </div>
        <FreeEntryFlow id="free" heading="Enter free now" />
        <div className="mx-auto max-w-[1100px] px-4 pb-8 text-sm text-slate-600">
          <p>No purchase necessary. Paid plans pay for our time, never for better odds.</p>
        </div>
      </main>
      <footer className="border-t border-[#E6E9EE] px-4 py-5 text-xs text-slate-500">
        <p className="flex flex-wrap gap-x-4 gap-y-1 font-semibold">
          <Link to="/rules" target={target} className="underline">Rules</Link>
          <Link to="/privacy" target={target} className="underline">Privacy</Link>
          <Link to="/terms" target={target} className="underline">Terms</Link>
        </p>
        <p className="mt-2">{FOOTER_LINE}</p>
      </footer>
    </div>
  )
}
