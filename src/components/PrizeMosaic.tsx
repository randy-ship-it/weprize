import prizes from '../data/prizeCollage.json'

type PrizeItem = { id: string; src: string; alt: string; label: string }

/** Tight, lively prize photos. Illustrative only. */
export function PrizeMosaic() {
  const items = prizes as PrizeItem[]
  return (
    <section className="border-t border-[#E6E9EE] bg-white py-10 sm:py-14" aria-label="Prize images">
      <div className="mx-auto max-w-[1100px] px-4">
        <div className="flex min-w-0 gap-3 overflow-x-auto pb-1 [scrollbar-width:thin] sm:grid sm:grid-cols-5 sm:overflow-visible">
          {items.slice(0, 5).map((item) => (
            <figure key={item.id} className="w-[148px] shrink-0 snap-start sm:w-auto">
              <div className="aspect-[4/5] overflow-hidden rounded-2xl bg-[#F3F5F8]">
                <img src={item.src} alt={item.alt} width={400} height={500} loading="lazy" decoding="async" className="h-full w-full object-cover" />
              </div>
              <figcaption className="mt-2 text-xs font-semibold text-navy-950">{item.label}</figcaption>
            </figure>
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-500">Illustrative only. These are not live contests.</p>
      </div>
    </section>
  )
}
