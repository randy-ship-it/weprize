#!/usr/bin/env python3
"""Precompute payout tiers for the homepage spin box (writes src/data/spinPool.json).

  TRACKER=/workspace/contests/tracker.csv python3 scripts/build-spin-tiers.py

Model (central estimate, vendored in ev_model.py): open + eligible contests, prize pool counted
once (e.g. "5 x $100" = $500 total), central entrant tiers, local contests x0.5 entrants, daily
contests x3 entrants. Packs pick the best entry slots first (EV per entry), counting daily
re-entries inside the pack window. Monte Carlo: each contest in the pack wins at most once,
P(win) = 1-(1-p)^m over its m entries, prize = one unit (pool / number of prizes).
"""
import json, os, re, random, sys
here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, here)
import ev_model as M  # noqa: E402

PACKS = [
    dict(id='once', name='Once', price='$9', entries=40, days=7, note='40 entries in 1 week'),
    dict(id='triple', name='Triple', price='$15', entries=100, days=21, note='100 entries over 3 weeks'),
    dict(id='year_round', name='Year-round', price='$19.99/mo', entries=150, days=30, note='150 entries a month'),
]
TRIALS = int(os.environ.get('TRIALS', '200000'))
BANNED = re.compile(r'\b(scale|mike|michael|etchells|glen|randy|gilling|sbg|silver ?birch|birch)\b', re.I)
HW = re.compile(r'\b(spas?|wellness|fitness|gym|yoga|vitamins?|supplements?|protein|health\w*|skin ?care|sleep|mattress|massage|retreat|sauna|jamieson|peloton|bikes?|ski|golf)\b', re.I)

def kind(t):
    if HW.search(t): return 'wellness'
    if re.search(r'\b(trip|flight|vacation|getaway|stay|nights?|resort|cruise|hotel)\b', t, re.I): return 'trip'
    if re.search(r'\b(car|truck|vehicle|suv|gmc)\b', t, re.I): return 'car'
    if re.search(r'(cash|\$|gift ?card|\bgc\b|visa)', t, re.I): return 'cash'
    if re.search(r'\b(tickets?|pass|concert|nhl|nba|show)\b', t, re.I): return 'tickets'
    return 'gear'

def label(c):
    raw = next((r['Prize'].strip() for r in M.by.get(c['k'], []) if r['Prize'].strip()), '')
    for s in (raw, c['name']):
        s = re.sub(r'\([^)]*\)', ' ', s or ''); s = re.sub(r'\(.*$', '', s)
        s = re.sub(r'~\$?[\d,.]+k?\+?|\bid\d+\b', ' ', s, flags=re.I)
        s = re.sub(r'\s+[—|–-]\s+.*$', '', s)
        s = re.sub(r'\s{2,}', ' ', s).strip(' ,;:·-')
        if len(s) >= 6 and not BANNED.search(s):
            return s if len(s) <= 46 else s[:44].rsplit(' ', 1)[0] + '…'
    return {'cash': 'Gift card prize', 'trip': 'Trip prize', 'car': 'Vehicle prize', 'wellness': 'Wellness prize'}.get(kind(raw), 'Prize pack')

def pack_contests(K, days):
    slots = sorted(((M.ev(c, 'central'), i) for i, c in enumerate(M.el) for _ in range(M.entries_avail(c, days))), reverse=True)[:K]
    m = {}
    for _, i in slots: m[i] = m.get(i, 0) + 1
    out = []
    for i, k in m.items():
        c = M.el[i]
        T = M.total(c); n = max(1, c['n'])
        p1 = min(0.5, M.ev(c, 'central') / T * n) if T else 0  # per-entry chance of one unit
        out.append(dict(l=label(c), v=round(T / n), t=round(T), m=k, p=1 - (1 - p1) ** k, c=kind(c['name'] + ' ' + c['prize']), ev=M.ev(c, 'central') * k))
    return out

rng = random.Random(20261130)
res = []
for pk in PACKS:
    cs = pack_contests(pk['entries'], pk['days'])
    totals = []
    for _ in range(TRIALS):
        s = 0
        for c in cs:
            if rng.random() < c['p']: s += c['v']
        totals.append(s)
    totals.sort()
    q = lambda f: totals[min(len(totals) - 1, int(f * len(totals)))]
    pool = sum(c['t'] for c in cs)
    buckets = {str(b): sum(1 for c in cs if c['t'] > b) for b in (100, 1000, 10000, 50000, 100000)}
    res.append(dict(pk, contests=len(cs), prizePool=pool, evModel=round(sum(c['ev'] for c in cs), 2),
                    mean=round(sum(totals) / len(totals), 2), median=q(0.5), top25=q(0.75), top10=q(0.90), top5=q(0.95),
                    pAny=round(sum(1 for t in totals if t > 0) / len(totals), 4), buckets=buckets,
                    pool=[dict(l=c['l'], v=c['v'], p=float(f"{c['p']:.4g}"), c=c['c']) for c in sorted(cs, key=lambda c: -c['v'])]))
    print(pk['id'], 'contests', len(cs), 'pool $', pool, 'EVmodel', res[-1]['evModel'], 'MCmean', res[-1]['mean'],
          'median', res[-1]['median'], 'p75', res[-1]['top25'], 'p90', res[-1]['top10'], 'p95', res[-1]['top5'], 'pAny', res[-1]['pAny'], 'buckets', buckets)
doc = dict(generated='2026-11-30', model='central', trials=TRIALS,
           method='Open, eligible contests from our entry log. Prize pools counted once. Central entrant estimates from published giveaway data; local contests x0.5, daily contests x3. Best contests first, daily re-entries counted.',
           packs=res)
json.dump(doc, open(os.path.join(here, '..', 'src', 'data', 'spinPool.json'), 'w'), separators=(',', ':'))
