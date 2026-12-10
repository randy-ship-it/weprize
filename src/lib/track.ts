import { useEffect, useState } from 'react'
/**
 * First-party attribution + conversion events.
 * src / pid / cid are persisted on first landing (localStorage + cookie, first touch wins).
 * Events go to Vercel Web Analytics custom events (no-op until Web Analytics is enabled on the project)
 * and to POST /api/events (first-party log). Server-side events (signup, contest_entry, survey_opt_in,
 * business_lead, paid) are recorded by their own endpoints so they cannot be spoofed from the page.
 */
import { track as vaTrack } from '@vercel/analytics'

export type TrackEvent =
  | 'page_view'
  | 'free_entry_start'
  | 'free_entry_submit'
  | 'signup'
  | 'contest_entry'
  | 'paid_tier_waitlist'
  | 'paid_checkout_click'
  | 'survey_opt_in'
  | 'business_lead'

export type Attr = {
  src?: string
  pid?: string
  cid?: string
  utm_source?: string
  utm_medium?: string
  utm_campaign?: string
}

const KEY = 'weprize_attr_v1'
const FIRST = ['src', 'pid', 'cid'] as const
const ALL = ['src', 'pid', 'cid', 'utm_source', 'utm_medium', 'utm_campaign'] as const
const SAFE = /[^\w.\-+:~ ]/g

function read(): Attr {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as Attr
  } catch {
    /* ignore */
  }
  const m = document.cookie.match(/(?:^|; )weprize_attr=([^;]*)/)
  if (m) {
    try {
      return JSON.parse(decodeURIComponent(m[1]!)) as Attr
    } catch {
      /* ignore */
    }
  }
  return {}
}

function write(a: Attr) {
  const s = JSON.stringify(a)
  try {
    localStorage.setItem(KEY, s)
  } catch {
    /* ignore */
  }
  try {
    document.cookie = `weprize_attr=${encodeURIComponent(s)};path=/;max-age=31536000;SameSite=Lax`
  } catch {
    /* ignore */
  }
}

/** Call on every route load. src/pid/cid are first-touch (never overwritten); utm_* refresh when present. */
export function captureAttribution(): Attr {
  const cur = read()
  const q = new URLSearchParams(window.location.search)
  const next: Attr = { ...cur }
  let changed = false
  for (const k of ALL) {
    const v = (q.get(k) || '').replace(SAFE, '').trim().slice(0, 80)
    if (!v) continue
    if ((FIRST as readonly string[]).includes(k) && next[k]) continue
    if (next[k] !== v) {
      next[k] = v
      changed = true
    }
  }
  if (changed) write(next)
  return next
}

export function getAttribution(): Attr {
  return read()
}

export function isFrontDoor(): boolean {
  return getAttribution().src === 'frontdoorplus'
}

export function track(event: TrackEvent, props: Record<string, string | number> = {}) {
  const attr = getAttribution()
  try {
    vaTrack(event, { ...attr, ...props } as Record<string, string | number>)
  } catch {
    /* Web Analytics off */
  }
  // Server-recorded events are written by their endpoint; the page only logs the client-side ones.
  if (!['page_view', 'free_entry_start', 'free_entry_submit', 'paid_tier_waitlist', 'paid_checkout_click'].includes(event)) return
  try {
    const body = JSON.stringify({ event, attr, path: window.location.pathname })
    if (navigator.sendBeacon) navigator.sendBeacon('/api/events', new Blob([body], { type: 'application/json' }))
    else void fetch('/api/events', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true })
  } catch {
    /* never block the UI on analytics */
  }
}

let cfg: Promise<{ paid_checkout: boolean }> | null = null
/** Server flag, WEPRIZE_PAID_CHECKOUT. Default off. */
export function loadConfig(): Promise<{ paid_checkout: boolean }> {
  if (!cfg) {
    cfg = fetch('/api/config')
      .then((r) => (r.ok ? r.json() : { paid_checkout: false }))
      .catch(() => ({ paid_checkout: false }))
  }
  return cfg
}

/** React hook: null while loading, then whether paid checkout (WEPRIZE_PAID_CHECKOUT=1) is open. */
export function usePaidCheckout(): boolean | null {
  const [open, setOpen] = useState<boolean | null>(null)
  useEffect(() => {
    let live = true
    void loadConfig().then((c) => live && setOpen(Boolean(c.paid_checkout)))
    return () => {
      live = false
    }
  }, [])
  return open
}
