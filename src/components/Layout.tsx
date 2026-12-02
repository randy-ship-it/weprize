import { Suspense, useEffect } from 'react'
import { Outlet, Link } from 'react-router-dom'
import { captureInboundRef } from '../lib/shareRef'
import { DisclaimerStrip } from './DisclaimerStrip'

export function Layout() {
  useEffect(() => {
    captureInboundRef()
  }, [])
  return (
    <div className="min-h-screen flex flex-col bg-white">
      <header className="border-b border-navy-950/5 bg-white">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center" aria-label="WePrize home">
            <img
              src="/brand/weprize-logo.svg"
              alt="WePrize"
              width={854}
              height={188}
              className="h-8 w-auto sm:h-9"
            />
          </Link>
          <Link to="/dashboard" className="text-sm font-medium text-slate-600 hover:text-teal-600">
            My entries
          </Link>
        </div>
      </header>
      <main className="flex-1 mx-auto w-full max-w-[1200px] px-4 py-8">
        <Suspense fallback={<div className="min-h-[50vh]" />}>
          <Outlet />
        </Suspense>
      </main>
      <footer className="border-t border-navy-950/10 bg-ice-50 text-slate-600">
        <div className="mx-auto grid max-w-[1200px] gap-8 px-4 py-10 text-sm sm:grid-cols-2 md:grid-cols-4">
          <div>
            <img
              src="/brand/weprize-logo.svg"
              alt="WePrize"
              width={854}
              height={188}
              className="mb-1.5 h-7 w-auto"
            />
            <p className="text-xs leading-relaxed">
              We enter free contests for you. Contests stay free on brand sites. We can&apos;t influence who wins.
            </p>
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
            title="Partners"
            links={[
              ['/partners', 'Partner with WePrize'],
              ['/advertise', 'Advertise'],
              ['/exclusives', 'Exclusives'],
              ['/qr', 'QR stickers'],
              ['/for-agents', 'For agents'],
            ]}
            extra={
              <a href="https://birchreserve.net" target="_blank" rel="noopener noreferrer" className="block hover:text-teal-600">
                Ad space · Birch Reserve
              </a>
            }
          />
          <FooterCol
            title="Legal"
            links={[
              ['/methodology', 'Methodology'],
              ['/disclaimer', 'Disclaimer'],
              ['/terms', 'Terms'],
              ['/privacy', 'Privacy'],
            ]}
          />
        </div>
        <div className="mx-auto max-w-[1200px] px-4 pb-6 text-xs">
          <p className="mb-1 text-sm font-semibold text-navy-950">Play responsibly</p>
          <p className="mb-2">Contests should stay fun. If chasing prizes or gambling stops feeling fun, free and confidential help is available.</p>
          <p className="flex flex-wrap gap-x-5 gap-y-1">
            <a href="https://connexontario.ca/" target="_blank" rel="noopener noreferrer" className="underline hover:text-teal-600">ConnexOntario</a>
            <a href="https://responsiblegambling.org/" target="_blank" rel="noopener noreferrer" className="underline hover:text-teal-600">Responsible Gambling Council</a>
            <a href="https://connexontario.ca/our-services/gambling-treatment/" target="_blank" rel="noopener noreferrer" className="underline hover:text-teal-600">Problem Gambling Helpline: 1-866-531-2600</a>
          </p>
        </div>
        <div className="mx-auto max-w-[1200px] px-4 pb-8">
          <DisclaimerStrip />
        </div>
      </footer>
    </div>
  )
}

function FooterCol({ title, links, extra }: { title: string; links: [string, string][]; extra?: React.ReactNode }) {
  return (
    <div className="space-y-1.5 text-xs">
      <p className="mb-2 text-sm font-semibold text-navy-950">{title}</p>
      {links.map(([to, label]) => (
        <Link key={to} to={to} className="block hover:text-teal-600">
          {label}
        </Link>
      ))}
      {extra}
    </div>
  )
}
