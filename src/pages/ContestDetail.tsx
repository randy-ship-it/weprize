import { Link, useParams } from 'react-router-dom'
import { RulesLinks } from '../components/RulesLinks'
import { ELIGIBILITY } from '../lib/org'
import { sponsorOf, sponsorRulesUrl } from '../lib/contestMeta'
import { useContests } from '../hooks/useContests'
import { FrictionBadgeRow } from '../components/FrictionBadge'
import { AutoClassChip } from '../components/AutoClassChip'
import { HealthPill } from '../components/HealthPill'
import { EvBand } from '../components/EvBand'
import { BirchAdSlot } from '../components/BirchAdSlot'
import { ContestCard } from '../components/ContestCard'
import { daysLeft, platformLabel, regionLabel } from '../lib/filters'

export function ContestDetail() {
  const { slug } = useParams()
  const { getBySlug, contests } = useContests()
  const contest = slug ? getBySlug(slug) : undefined

  if (!contest) {
    return (
      <div className="rounded-2xl border border-dashed border-navy-950/20 bg-white p-10 text-center">
        <p className="text-navy-950 font-semibold mb-2">Contest not found</p>
        <p className="text-sm text-slate-600 mb-4">That slug is not in the draft seed.</p>
        <Link to="/contests" className="text-teal-600 hover:underline text-sm">
          Back to feed
        </Link>
      </div>
    )
  }

  const left = contest.days_left ?? daysLeft(contest.close_at_et)
  const exclusive = contest.exclusive || contest.source === 'scale_health'
  const related = contests
    .filter(
      (c) =>
        c.id !== contest.id &&
        c.health !== 'dead' &&
        (c.soft_field === contest.soft_field ||
          c.platform_family === contest.platform_family ||
          (!!c.exclusive && !!contest.exclusive)),
    )
    .slice(0, 3)

  return (
    <div className="space-y-6 max-w-3xl">
      <Link to="/contests" className="text-sm text-teal-600 hover:underline">
        ← Contests
      </Link>

      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {exclusive ? (
            <span className="inline-flex rounded-full border border-soft-gold/50 bg-soft-gold/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-navy-800">
              Partner · Scale Health
            </span>
          ) : null}
          <AutoClassChip value={contest.auto_class} />
          <HealthPill contest={contest} />
          <span className="text-xs rounded-full bg-navy-950/5 px-2 py-0.5">{regionLabel(contest.region)}</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-navy-950 tracking-tight">{contest.name}</h1>
        <p className="text-slate-600 leading-relaxed">{contest.prize_text}</p>
      </header>

      <section className="card-surface rounded-2xl p-5 space-y-3">
        <h2 className="text-sm font-semibold text-navy-950">Prize</h2>
        {contest.prize_tiers?.length ? (
          <ul className="text-sm text-slate-600 space-y-1">
            {contest.prize_tiers.map((t, i) => (
              <li key={i} className="tabular">
                {t.n}× ${t.arv_cad.toLocaleString('en-CA')} CAD ({t.type})
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-600">
            {contest.pool_source === 'top_only_unknown_tiers'
              ? 'Top prize known; tier list incomplete (top_only_unknown_tiers).'
              : contest.prize_text}
          </p>
        )}
        {contest.prize_pool_cad != null ? (
          <p className="text-xs text-slate-600 tabular">
            Face pool ~${contest.prize_pool_cad.toLocaleString('en-CA')} CAD
          </p>
        ) : null}
      </section>

      <BirchAdSlot slotId="detail_mid" />

      <section className="card-surface rounded-2xl p-5 space-y-3">
        <h2 className="text-sm font-semibold text-navy-950">Friction before you enter</h2>
        <FrictionBadgeRow badges={contest.friction_badges} />
        <EvBand contest={contest} />
      </section>

      <section className="card-surface rounded-2xl p-5 space-y-2 text-sm text-slate-600">
        <p>
          <span className="font-medium text-navy-950">Sponsor:</span> {sponsorOf(contest)}
        </p>
        <p data-testid="eligibility">
          <span className="font-medium text-navy-950">WePrize:</span> {ELIGIBILITY}
        </p>
        <p>
          <span className="font-medium text-navy-950">Sponsor eligibility:</span>{' '}
          {contest.eligibility_summary ?? 'See official rules.'}
        </p>
        <p>
          <span className="font-medium text-navy-950">Provinces:</span>{' '}
          {contest.provinces?.join(', ') ?? 'See rules'}
        </p>
        <p>
          <span className="font-medium text-navy-950">Household rule:</span>{' '}
          {contest.household_rule ?? 'unknown'}
        </p>
        <p>
          <span className="font-medium text-navy-950">Platform:</span> {platformLabel(contest.platform_family)}
        </p>
        <p>
          <span className="font-medium text-navy-950">Closes:</span>{' '}
          {contest.close_at_et
            ? new Date(contest.close_at_et).toLocaleString('en-CA', { timeZone: 'America/Toronto' }) + ' ET'
            : 'TBD'}
          {left != null ? ` (${left}d)` : ''}
        </p>
        {contest.minutes_to_enter != null ? (
          <p>
            <span className="font-medium text-navy-950">Minutes to enter (est.):</span> {contest.minutes_to_enter}
          </p>
        ) : null}
      </section>

      <div className="flex flex-wrap gap-3">
        {/* Public URLs stripped, inventory stays server-side for assist fulfill */}
        <Link to="/pricing" className="btn-primary px-5 py-2.5 text-sm">
          Let WePrize apply
        </Link>
        <Link to="/jackpot" className="btn-ghost px-5 py-2.5 text-sm text-navy-950">
          Survey → +10 free applies
        </Link>
        <a href="/#free" className="rounded-xl border border-teal-600/40 bg-teal-50 px-5 py-2.5 text-sm font-semibold text-teal-700">
          Enter free now
        </a>
        {exclusive ? (
          <Link to="/exclusives" className="btn-ghost px-5 py-2.5 text-sm text-navy-950">
            All partner contests
          </Link>
        ) : null}
      </div>

      <RulesLinks sponsorRules={sponsorRulesUrl(contest)} sponsor={sponsorOf(contest)} />

      <div className="rounded-xl border border-dashed border-navy-950/15 bg-white/70 p-4 text-xs text-slate-600">
        Receipt vault (coming) · assist statuses: queued → applied → confirm_sent → customer_otp → confirmed | failed · Contest Bot engine
      </div>

      {related.length ? (
        <section>
          <h2 className="text-lg font-semibold text-navy-950 mb-3">Related</h2>
          <div className="grid gap-4">
            {related.map((c) => (
              <ContestCard key={c.id} contest={c} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  )
}
