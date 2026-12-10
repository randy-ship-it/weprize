import { Link } from 'react-router-dom'

/** Sits beside every entry button: the sponsor's rules (they govern) and WePrize's own rules. */
export function RulesLinks({ sponsorRules, sponsor, className = '' }: { sponsorRules?: string; sponsor?: string; className?: string }) {
  return (
    <p className={`text-xs text-slate-500 ${className}`}>
      {sponsorRules ? (
        <>
          <a href={sponsorRules} target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-2 hover:text-navy-950">
            {sponsor ? `${sponsor} official rules` : 'Official rules'}
          </a>
          {' · '}
        </>
      ) : null}
      <Link to="/rules" className="font-semibold underline underline-offset-2 hover:text-navy-950">
        WePrize rules
      </Link>
      {' · No purchase necessary'}
    </p>
  )
}
