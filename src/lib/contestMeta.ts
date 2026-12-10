import type { Contest } from '../types/contest'

/** Sponsor display name, derived from the contest's own rules or entry URL host. No invented names. */
export function sponsorOf(c: Contest): string {
  if ((c.platform_family as string) === 'scale_health' || c.source === 'scale_health') return 'Scale Health'
  const raw = c.rules_url || c.url || ''
  try {
    const h = new URL(raw).hostname.replace(/^www\./, '')
    if (h === 'weprize.net') return 'WePrize partner'
    return h
  } catch {
    return 'Sponsor'
  }
}

/** The sponsor's own rules link. Falls back to the entry page, which carries the rules. */
export function sponsorRulesUrl(c: Contest): string {
  return c.rules_url || c.url
}
