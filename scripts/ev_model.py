"""Vendored from the WePrize EV analysis (weprize-ev/ev.py, Nov 30 2026): contest grouping,
prize-pool-counted-once total(), entrant tiers (punitive / central / optimistic), local x0.5,
daily entrants xDMULT, and re-entries per window. Reads the private tracker CSV (path via
TRACKER env); outputs nothing by itself. Used by build-spin-tiers.py."""
import csv,re,json,collections,datetime as dt
TODAY=dt.date(2026,11,30)
import os
DMULT=float(os.environ.get('DMULT','3'))
rows=list(csv.DictReader(open(os.environ.get('TRACKER','/workspace/contests/tracker.csv'),encoding='utf-8',errors='replace')))
rows=[r for r in rows if 'mich' not in r['Entrant'].lower()]
TIERS={'punitive':[(250,5000),(1000,15000),(5000,40000),(20000,100000),(1e12,300000)],
       'central':[(250,1500),(1000,4000),(5000,12000),(20000,50000),(1e12,250000)],
       'optimistic':[(250,500),(1000,1000),(5000,3000),(20000,15000),(1e12,100000)]}
def val(s):
    m=re.search(r'\d+(?:\.\d+)?',s.replace(',',''));return float(m.group()) if m else 0
def nprz(t):
    for p in [r'1 of (\d{1,4})',r'(\d{1,4})\s+(?:prizes|winners)',r'\b(\d{1,3})\s?[x×]\s']:
        m=re.search(p,t,re.I)
        if m: return min(200,max(1,int(m.group(1))))
    return 1
def unit(prize,v,n):
    # per-prize value when label is "N x $X" style
    m=re.search(r'\d+\s?[x×]\s?\$?([\d,]+)',prize)
    if m and n>1:
        u=val(m.group(1))
        if 0<u<v: return u
    return v
LOCAL=re.compile(r'\b(radio|fm|am\b|\d{2,3}\.\d|kx\d|z10|chch|edge|ontario only|on only|on 19\+|on age|ottawa|hamilton|toronto|gta|kingston|barrie|bracebridge|local|in-store|household|flyers|tribute|cookbook|baby ?show|woobox|skill test|mail-in|npn)\b',re.I)
def cls(st,sk,notes):
    s=(st+' '+sk).lower()
    if s.startswith('entered'): return 'entered'
    if re.search(r'social|instagram|facebook|tiktok',s): return 'social_only'
    if re.search(r'purchase|receipt|card|membership|business|subscribe|upc|pin',s): return 'purchase_or_member'
    if re.search(r'ineligible|regional',s): return 'ineligible_region'
    if re.search(r'captcha|turnstile|cloudflare',s): return 'captcha'
    if re.search(r'login|account',s): return 'login'
    if re.search(r'dob|age',s): return 'dob_age'
    if re.search(r'phone',s): return 'phone'
    if re.search(r'consent|newsletter|marketing',s): return 'forced_consent'
    if re.search(r'keyword|onair|essay|photo|manual|human',s): return 'human_task'
    if re.search(r'browser|no_visible_form|hydration|no_submit|no_confirm|js|assist',s): return 'browser'
    if re.search(r'closed|expired|ended',s): return 'closed'
    if re.search(r'dup|false_positive',s): return 'dup'
    return 'other'
by={}
for r in rows:
    k=re.sub(r'[^a-z0-9]+',' ',r['Contest Name'].lower()).strip()[:40]
    if k: by.setdefault(k,[]).append(r)
C=[]
for k,rs in by.items():
    last=rs[-1]; prize=' '.join(r['Prize'] for r in rs)
    v=max([val(r['Prize Value CAD']) for r in rs]+[0])
    txt=' '.join(r['Contest Name']+' '+r['Prize']+' '+r['Odds Notes']+' '+r['Notes'] for r in rs)
    n=nprz(txt); u=unit(prize,v,n)
    cds=[r['Close Date ET'][:10] for r in rs if re.match(r'\d{4}-\d\d-\d\d',r['Close Date ET'][:10])]
    cd=dt.date.fromisoformat(max(cds)) if cds else None
    entered=any(r['Status'].lower().startswith('entered') for r in rs)
    c=cls(last['Status'],last['Skip Reason'],txt) if not entered else 'entered'
    daily=bool(re.search(r'\bdaily\b|per day|/day|each day|once a day|1/day|re-enter',txt,re.I))
    weekly=bool(re.search(r'\bweekly\b|per week|/week',txt,re.I)) and not daily
    nent=sum(r['Status'].lower().startswith('entered') for r in rs)
    C.append(dict(k=k,v=v,u=u,n=n,cd=cd,cls=c,daily=daily,weekly=weekly,local=bool(LOCAL.search(txt)),entered=entered,nent=nent,url=last['URL'],prize=prize[:300],name=last['Contest Name'][:60]))
def total(c):
    m=re.search(r'(?:1 of\s*)?(\d{1,3})\s?[x×]\s?\$?([\d,]{2,7})',c.get('prize',''))
    if m and int(m.group(1))>1: return max(c['v'],int(m.group(1))*val(m.group(2)))
    return c['v']
def p(c,model,localadj=True):
    e=next(e for m,e in TIERS[model] if c['u']*c['n']<m) if model!='punitive' else next(e for m,e in TIERS[model] if c['v']<m)
    if localadj and c['local'] and model!='punitive': e*=0.5
    return min(0.5,c['n']/e)
def ev(c,model,fixunit=True,localadj=True):
    if model=='punitive' and not fixunit: return p(c,model,False)*c['v']
    T=total(c)
    tiers=TIERS[model]
    e=next(e for m,e in tiers if T<m)
    if localadj and c['local'] and model!='punitive': e*=0.5
    if c['daily']: e*=DMULT
    return min(T/e, 0.5*T)
op=[c for c in C if c['cd'] and c['cd']>=TODAY and 10<=c['v']<=150000]
el=[c for c in op if c['cls'] not in('social_only','purchase_or_member','ineligible_region','closed','dup','forced_consent')]
# re-entries available through Dec 31 / pack windows
def entries_avail(c,days):
    left=max(1,min(days,(c['cd']-TODAY).days+1))
    return left if c['daily'] else (max(1,left//7) if c['weekly'] else 1)
