#!/usr/bin/env python3
"""Recalibrate everything the site shows about odds and payouts from the tracker CSV. No browsing.

  scripts/recalibrate.sh            (wrapper; see it for env vars)
  TRACKER=/workspace/contests/tracker.csv python3 scripts/recalibrate.py

Writes (all committed, all public-safe: prize text, values, estimates; no entrant identities):
  src/data/spinPool.json   pack tiers (top 5/10/25%, median, mean, ROI) + prize buckets, from a Monte Carlo
  src/data/evCards.json    one record per eligible contest: prize, est. entrants, odds 1 in N, EV per entry
Writes a private audit (names + reasons) to $OUT_DIR (default /workspace/weprize-ev/audit-<date>.json).

Audit (scripts/ev_model.py): dedupe by idNNN tag / URL / name; drop expired, no close date, no known value,
status-excluded; fix prize-count mis-parses ("$600 prizes" is not 600 prizes); add "coming soon" placeholders
from scripts/placeholders.json (PLACEHOLDERS=0 to leave them out of the model).

Model (central estimate): prize pool counted once ("5 x $100" = $500), central entrant tiers, local x0.5
entrants, daily x3 entrants. Packs pick the best entry slots first (EV per entry), counting daily re-entries
inside the pack window. Monte Carlo: each contest in the pack wins at most once,
P(win) = 1-(1-p)^m over its m entries, prize = one unit (pool / number of prizes).
"""
import json, os, re, random, sys, datetime as dt
here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, here)
import ev_model as M  # noqa: E402

PACKS = [
    dict(id='once', name='All in', price='$8/mo', priceMo=8, entries=40, days=7, note='40 entries in 1 week'),
    dict(id='year_round', name='Year-round', price='$16/mo', priceMo=16, entries=150, days=30, note='150 entries a month'),
]
TRIALS = int(os.environ.get('TRIALS', '200000'))
# Labels must never carry partner/owner names. Extra private tokens live outside the repo (one per line).
_extra = []
try: _extra = [l.strip() for l in open(os.environ.get('BANNED_FILE', '/workspace/weprize-ev/banned-labels.txt')) if l.strip()]
except OSError: pass
BANNED = re.compile(r'\b(' + '|'.join(['scale', 'glen', 'sbg', 'silver ?birch', 'birch'] + [re.escape(t) for t in _extra]) + r')\b', re.I)
HW = re.compile(r'\b(spas?|wellness|fitness|gym|yoga|vitamins?|supplements?|protein|health\w*|skin ?care|sleep|mattress|massage|retreat|sauna|jamieson|peloton|bikes?|ski|golf)\b', re.I)

def kind(t):
    if re.search(r'\b(robot|humanoid)\b', t, re.I): return 'robot'
    if HW.search(t): return 'wellness'
    if re.search(r'\b(trip|flight|vacation|getaway|stay|nights?|resort|cruise|hotel)\b', t, re.I): return 'trip'
    if re.search(r'\b(car|truck|vehicle|suv|gmc)\b', t, re.I): return 'car'
    if re.search(r'(cash|\$|gift ?card|\bgc\b|visa)', t, re.I): return 'cash'
    if re.search(r'\b(tickets?|pass|concert|nhl|nba|show)\b', t, re.I): return 'tickets'
    return 'gear'

def label(c):
    if c.get('placeholder'): return c['ph']['label']
    raw = next((r['Prize'].strip() for r in M.by.get(c['k'], []) if r['Prize'].strip()), '')
    for s in (raw, c['name']):
        s = re.sub(r'\([^)]*\)', ' ', s or ''); s = re.sub(r'\(.*$', '', s)
        s = re.sub(r'~\$?[\d,.]+k?\+?|\bid\d+\b', ' ', s, flags=re.I)
        s = re.sub(r'\s+[—|–-]\s+.*$', '', s)
        s = re.sub(r'\s{2,}', ' ', s).strip(' ,;:·-')
        if len(s) >= 6 and not BANNED.search(s) and not re.fullmatch(r'(unknown|n/?a|tbd|prize|gift card)', s, re.I):
            return s if len(s) <= 52 else s[:50].rsplit(' ', 1)[0].rstrip(' ,;+-') + '…'
    return {'cash': 'Gift card prize', 'trip': 'Trip prize', 'car': 'Vehicle prize', 'wellness': 'Wellness prize'}.get(kind(raw), 'Prize pack')

def pack_contests(K, days, recurring_only=False):
    slots = sorted(((M.ev(c, 'central'), i) for i, c in enumerate(M.el) if not (recurring_only and c.get('placeholder')) for _ in range(M.entries_avail(c, days))), reverse=True)[:K]
    m = {}
    for _, i in slots: m[i] = m.get(i, 0) + 1
    out = []
    for i, k in m.items():
        c = M.el[i]
        T = M.total(c); n = max(1, c['n'])
        p1 = min(0.5, M.ev(c, 'central') / T * n) if T else 0  # per-entry chance of one unit
        out.append(dict(k=c['k'], l=label(c), v=round(T / n), t=round(T), m=k, p=1 - (1 - p1) ** k, c=kind(c['name'] + ' ' + c['prize']), ev=M.ev(c, 'central') * k))
    return out

def card(c):
    """One contest as the site shows it: prize, est. entrants, odds 1 in N, EV per entry."""
    T = M.total(c); n = max(1, c['n']); e_ev = M.ev(c, 'central')
    e = c['e'] if c.get('e') else T / e_ev if e_ev else 0           # est. entrants behind the EV
    return dict(id=c['k'] if c.get('placeholder') else stable_id(c['k']), l=label(c), c=kind((c['name'] + ' ' + c['prize'])),
                v=round(T), n=n, e=round(e), odds=round(e / n) if e else 0, ev=round(e_ev, 4),
                close=c['cd'].isoformat() if c['cd'] else None, daily=c['daily'],
                soon=bool(c.get('placeholder')))

def stable_id(k):
    import hashlib
    return 'c' + hashlib.sha1(k.encode()).hexdigest()[:6]

def load_volumes():
    """Entries per year per tier from the fulfilment worker (TIER_VOLUMES, default /workspace/weprize-ev/tier-volumes.json).
    Accepts {"once": 480} or {"once": {"entries_per_year": 480, "automatable": true}}; "automatable": false (or
    "drop": true) removes that tier from the site. Without the file: the pack volumes scaled to a year (x12)."""
    path = os.environ.get('TIER_VOLUMES', '/workspace/weprize-ev/tier-volumes.json')
    if not os.path.exists(path): return {}, 'pack volumes x12 (no tier-volumes.json)'
    raw = json.load(open(path)); raw = raw.get('tiers', raw) if isinstance(raw, dict) else {}
    out = {}
    for pid, v in raw.items():
        if isinstance(v, (int, float)): out[pid] = dict(entries=float(v), drop=False)
        elif isinstance(v, dict):
            e = next((v[k] for k in ('entries_per_year', 'entriesPerYear', 'entries_yr', 'annual_entries', 'entries') if isinstance(v.get(k), (int, float))), None)
            out[pid] = dict(entries=e, drop=bool(v.get('drop')) or v.get('automatable') is False)
    return out, os.path.basename(path)

VOL, VOL_SRC = load_volumes()
YEAR_TRIALS = int(os.environ.get('YEAR_TRIALS', '100000'))
rng = random.Random(20261130)
PH = [dict(k=c['k'], l=label(c), v=round(M.total(c)), p=min(0.5, M.ev(c, 'central') / M.total(c) * max(1, c['n'])), c='robot') for c in M.PLACEHOLDERS]
res = []
for pk in PACKS:
    vol = VOL.get(pk['id'], {})
    if vol.get('drop'):
        print(pk['id'], 'DROPPED by tier-volumes.json'); continue
    if vol.get('entries'): pk = dict(pk, entries=max(1, round(vol['entries'] / 12)))
    priceYr = pk['priceMo'] * 12
    cs = pack_contests(pk['entries'], pk['days'], recurring_only=True)   # placeholders are one-time, handled below
    totals = []
    for _ in range(TRIALS):
        s = 0
        for c in cs:
            if rng.random() < c['p']: s += c['v']
        totals.append(s)
    totals.sort()
    q = lambda f: totals[min(len(totals) - 1, int(f * len(totals)))]
    # One member-year = 12 independent months of the recurring book + each coming-soon contest entered once.
    yr = []
    for _ in range(YEAR_TRIALS):
        t = sum(rng.choices(totals, k=12))
        for h in PH:
            if rng.random() < h['p']: t += h['v']
        yr.append(t)
    yr.sort()
    qy = lambda f: yr[min(len(yr) - 1, int(f * len(yr)))]
    meanYr = sum(yr) / len(yr)
    pool = sum(c['t'] for c in cs)
    allc = [c['t'] for c in cs] + [h['v'] for h in PH]
    buckets = {str(b): sum(1 for t in allc if t > b) for b in (100, 1000, 10000, 50000, 100000)}
    res.append(dict(pk, contests=len(cs) + len(PH), prizePool=pool, evModel=round(sum(c['ev'] for c in cs), 2),
                    mean=round(sum(totals) / len(totals), 2), median=q(0.5), top25=q(0.75), top10=q(0.90), top5=q(0.95),
                    pAny=round(sum(1 for t in totals if t > 0) / len(totals), 4), buckets=buckets,
                    year=dict(entries=pk['entries'] * 12 + len(PH), priceYr=priceYr, mean=round(meanYr), perDollar=round(meanYr / priceYr, 2),
                              median=qy(0.5), top25=qy(0.75), top10=qy(0.90), top5=qy(0.95), pAny=round(sum(1 for t in yr if t > 0) / len(yr), 4),
                              potEntered=pool * 12 + sum(h['v'] for h in PH), volumeSource=VOL_SRC if vol.get('entries') else 'pack volumes x12',
                              placeholderEv=round(sum(h['p'] * h['v'] for h in PH))),
                    ph=PH,
                    pool=[dict(l=c['l'], v=c['v'], p=float(f"{c['p']:.4g}"), c=c['c']) for c in sorted(cs, key=lambda c: -c['v'])]))
    y = res[-1]['year']
    print(pk['id'], 'contests', res[-1]['contests'], 'monthly: mean', res[-1]['mean'], 'median', res[-1]['median'], '| YEAR entries', y['entries'], 'mean', y['mean'],
          '$/$1', y['perDollar'], 'median', y['median'], 'p75', y['top25'], 'p90', y['top10'], 'p95', y['top5'], 'pAny', y['pAny'], 'pot', y['potEntered'], 'ph-ev', y['placeholderEv'], 'src', y['volumeSource'])
today = M.TODAY.isoformat()
cards = sorted((card(c) for c in M.el), key=lambda x: -x['ev'])
allT = [x['v'] for x in cards]
allstats = dict(contests=len(cards), prizePool=sum(allT), avgEv=round(sum(x['ev'] for x in cards) / max(1, len(cards)), 3),
                buckets={str(b): sum(1 for v in allT if v > b) for b in (100, 1000, 10000, 50000, 100000)})
doc = dict(generated=today, model='central', trials=TRIALS, includesPlaceholders=bool(M.PLACEHOLDERS),
           method='Open, eligible contests from our entry log. Prize pools counted once. Central entrant estimates from published giveaway data; local contests x0.5, daily contests x3. Best contests first, daily re-entries counted.',
           all=allstats, packs=res)
json.dump(doc, open(os.path.join(here, '..', 'src', 'data', 'spinPool.json'), 'w'), separators=(',', ':'))
json.dump(dict(generated=today, model='central', all=allstats, audit=M.AUDIT, cards=cards),
          open(os.path.join(here, '..', 'src', 'data', 'evCards.json'), 'w'), separators=(',', ':'))
# Private audit: names and reasons stay out of the repo.
out = os.environ.get('OUT_DIR', '/workspace/weprize-ev')
if os.path.isdir(out):
    drops = [dict(name=c['name'], v=c['v'], close=str(c['cd']), cls=c['cls'], why=('no_value' if c['v'] < 10 else 'expired' if c['cd'] and c['cd'] < M.TODAY else 'no_close_date' if not c['cd'] else 'status:' + c['cls'] if c['cls'] in M.SKIP else 'kept'))
             for c in M.C]
    json.dump(dict(generated=today, summary=M.AUDIT, parse_fixed=[c['name'] for c in M.C if c['fixed']], rows=drops),
              open(os.path.join(out, f'audit-{today}.json'), 'w'), indent=1, default=str)
print('AUDIT', json.dumps(M.AUDIT))
print('ALL', json.dumps(allstats))
