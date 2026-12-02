import { Link } from 'react-router-dom'

/** Compact partnerships call-out, above the footer. */
export function PartnerBand() {
  return (
    <section id="partner" className="border-t border-[#E6E9EE] bg-[#F8FAFB] py-12 sm:py-14" aria-labelledby="partner-h">
      <div className="mx-auto flex max-w-[1100px] flex-col gap-5 px-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 id="partner-h" className="text-2xl font-extrabold tracking-tight text-navy-950 sm:text-3xl">Partner with us</h2>
          <p className="mt-1.5 max-w-xl text-base text-slate-600">
            Charities, addiction and gambling-support organizations, and sponsors: tell us how we can work together.
          </p>
        </div>
        <Link to="/partners#partner-form" className="btn-primary inline-flex shrink-0 items-center justify-center px-7 py-3.5 text-base">
          Partner with us
        </Link>
      </div>
    </section>
  )
}
