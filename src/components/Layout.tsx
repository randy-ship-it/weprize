import { Suspense, useEffect } from 'react'
import { Outlet, Link, useLocation } from 'react-router-dom'
import { captureInboundRef } from '../lib/shareRef'
import { captureAttribution, track } from '../lib/track'
import { FOOTER_LINE } from '../lib/org'
import { DisclaimerStrip } from './DisclaimerStrip'

export function Layout() {
  const path = useLocation().pathname
  const home = path === '/' || path === '/how-it-works'
  useEffect(() => {
    captureInboundRef()
  }, [])
  useEffect(() => {
    captureAttribution()
    track('page_view')
  }, [path])
  return (
    <div className="min-h-screen flex flex-col bg-white">
      <header className="sticky top-0 z-30 border-b border-[#E6E9EE] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1100px] items-center justify-between px-4 py-3">
          <Link to="/" className="flex min-w-0 items-center" aria-label="WePrize home">
            <img
              src="/brand/weprize-logo.svg"
              alt="WePrize"
              width={854}
              height={188}
              className="h-7 w-auto sm:h-9"
            />
          </Link>
          <nav className="flex items-center gap-1 text-sm font-semibold text-slate-600" aria-label="Main">
            <Link to="/contests" className="hidden rounded-lg px-3 py-2 hover:text-navy-950 sm:block">Contests</Link>
            <a href="/#plans" className="hidden rounded-lg px-3 py-2 hover:text-navy-950 sm:block">Plans</a>
            <Link to="/dashboard" className="rounded-lg px-3 py-2 hover:text-navy-950">My entries</Link>
            <a href="/#free" className="btn-primary ml-1 px-4 py-2 text-sm">Free entries</a>
          </nav>
        </div>
      </header>
      <main className={home ? 'flex-1 w-full' : 'flex-1 mx-auto w-full max-w-[1200px] px-4 py-8'}>
        <Suspense fallback={<div className="min-h-screen" />}>
          <Outlet />
        </Suspense>
      </main>
      <footer className="border-t border-[#E6E9EE] bg-white text-slate-600">
        <div className="mx-auto grid max-w-[1100px] gap-8 px-4 py-10 text-sm sm:grid-cols-2 md:grid-cols-4">
          <div>
            <img
              src="/brand/weprize-logo.svg"
              alt="WePrize"
              width={854}
              height={188}
              className="mb-1.5 h-7 w-auto"
            />
            <p className="text-xs leading-relaxed">Free contests, entered for you. We can&apos;t influence who wins.</p>
          </div>
          <FooterCol
            title="Contests"
            links={[
              ['/how-it-works', 'How it works'],
              ['/pricing', 'Pricing'],
              ['/prizes', 'What you could win'],
              ['/contests', 'Contest feed'],
              ['/submit', 'Suggest a contest'],
              ['/dashboard', 'My entries'],
            ]}
          />
          <FooterCol
            title="Guides"
            plain
            links={[
              ['/free-contest-entry-service-canada', 'Free contest entry service in Canada'],
              ['/does-a-contest-entry-service-work', 'Does a contest entry service work?'],
              ['/humanoid-for-home-contest', 'Humanoid for Home contest'],
            ]}
          />
          <FooterCol
            title="Partners"
            links={[
              ['/partners', 'Partner with us'],
              ['/business', 'For business'],
              ['/exclusives', 'Partner contests'],
              ['/qr', 'QR stickers'],
              ['/for-agents', 'For agents'],
            ]}
            extra={
              <a href="https://birchreserve.net" target="_blank" rel="noopener noreferrer" className="block hover:text-navy-950">
                Ad space · Birch Reserve
              </a>
            }
          />
          <FooterCol
            title="Legal"
            links={[
              ['/rules', 'Rules'],
              ['/methodology', 'Methodology'],
              ['/disclaimer', 'Disclaimer'],
              ['/terms', 'Terms'],
              ['/privacy', 'Privacy'],
            ]}
          />
        </div>
        <div className="mx-auto max-w-[1100px] px-4 pb-6 text-xs">
          <p className="mb-1 text-sm font-semibold text-navy-950">Play responsibly</p>
          <p className="mb-2">If chasing prizes stops being fun, free and confidential help is available.</p>
          <p className="flex flex-wrap gap-x-5 gap-y-1">
            <a href="https://connexontario.ca/" target="_blank" rel="noopener noreferrer" className="underline hover:text-navy-950">ConnexOntario</a>
            <a href="https://responsiblegambling.org/" target="_blank" rel="noopener noreferrer" className="underline hover:text-navy-950">Responsible Gambling Council</a>
            <a href="https://connexontario.ca/our-services/gambling-treatment/" target="_blank" rel="noopener noreferrer" className="underline hover:text-navy-950">Problem Gambling Helpline: 1-866-531-2600</a>
          </p>
        </div>
        <div className="mx-auto max-w-[1100px] px-4 pb-4">
          <DisclaimerStrip />
        </div>
        <p className="mx-auto max-w-[1100px] px-4 pb-8 text-xs text-slate-500" data-testid="footer-address">{FOOTER_LINE}</p>
      </footer>
    </div>
  )
}

function FooterCol({ title, links, extra, plain }: { title: string; links: [string, string][]; extra?: React.ReactNode; plain?: boolean }) {
  return (
    <div className="space-y-1.5 text-xs">
      <p className="mb-2 text-sm font-semibold text-navy-950">{title}</p>
      {links.map(([to, label]) =>
        plain ? (
          // Static answer pages live outside the SPA router, so these must be real links.
          <a key={to} href={to} className="block hover:text-navy-950">
            {label}
          </a>
        ) : (
          <Link key={to} to={to} className="block hover:text-navy-950">
            {label}
          </Link>
        ),
      )}
      {extra}
    </div>
  )
}
