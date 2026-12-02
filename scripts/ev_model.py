"""WePrize EV model (from weprize-ev/ev.py, Nov 30 2026) plus a data audit. Contest grouping with
de-duplication (same idNNN tag, same URL, or same name), prize-pool-counted-once total(), entrant
tiers (punitive / central / optimistic; inclusive thresholds), local x0.5, daily entrants xDMULT, re-entries per window,
and "coming soon" placeholder contests from scripts/placeholders.json.
Reads the private tracker CSV (TRACKER env) and TODAY (YYYY-MM-DD env, default: box date).
Prints nothing by itself. Used by recalibrate.py."""
import csv,re,json,collections,datetime as dt
import os
TODAY=dt.date.fromisoformat(os.environ['TODAY']) if os.environ.get('TODAY') else dt.date.today()
DMULT=float(os.environ.get('DMULT','3'))
rows=list(csv.DictReader(open(os.environ.get('TRACKER','/workspace/contests/tracker.csv'),encoding='utf-8',errors='replace')))
rows=[r for r in rows if 'mich' not in r['Entrant'].lower()]
TIERS={'punitive':[(250,5000),(1000,15000),(5000,40000),(20000,100000),(1e12,300000)],
       'central':[(250,1500),(1000,4000),(5000,12000),(20000,50000),(1e12,250000)],
       'optimistic':[(250,500),(1000,1000),(5000,3000),(20000,15000),(1e12,100000)]}
def val(s):
    m=re.search(r'\d+(?:\.\d+)?',s.replace(',',''));return float(m.group()) if m else 0
def nprz(t):
    # "$600 prizes" is a dollar amount, not a prize count (the Gleam iPhone 200 x $15 bug)
    for p in [r'1 of (\d{1,4})',r'(?<![\$\d,.])(\d{1,4})\s+(?:prizes|winners)',r'(?<![\$\d,.])\b(\d{1,3})\s?[x×]\s']:
        m=re.search(p,t,re.I)
        if m: return min(200,max(1,int(m.group(1))))
    return 1
def _old_nprz(t):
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
# "am" alone matches tracker notes ("AM Dec 1"). Require a radio frequency, e.g. 1050 AM.
LOCAL=re.compile(r'\b(radio|fm|\d{3,4}\s*am\b|\d{2,3}\.\d|kx\d|z10|chch|edge|ontario only|on only|on 19\+|on age|ottawa|hamilton|toronto|gta|kingston|barrie|bracebridge|local|in-store|household|flyers|tribute|cookbook|baby ?show|woobox|skill test|mail-in|npn)\b',re.I)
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
def total(c):
    m=re.search(r'(?:1 of\s*)?(\d{1,3})\s?[x×]\s?\$?([\d,]{2,7})',c.get('prize',''))
    if m and int(m.group(1))>1: return max(c['v'],int(m.group(1))*val(m.group(2)))
    return c['v']
def _urlkey(u):
    u=(u or '').strip().lower()
    if not u.startswith('http'): return ''
    u=re.sub(r'^https?://(www\.)?','',u.split('#')[0].split('?')[0]).rstrip('/')
    if re.match(r'(instagram|facebook|fb|twitter|x|tiktok|linktr|l\.instagram)\.',u): return ''   # social hubs hold many contests
    return u if '/' in u else ''   # bare domains are too generic to merge on
def _namekey(n): return re.sub(r'[^a-z0-9]+',' ',n.lower()).strip()[:40]
def _idtag(n):
    m=re.search(r'\bid(\d{2,5})\b',n,re.I);return 'id'+m.group(1) if m else ''
# Union rows that share an idNNN tag, a URL, or a name key, so one contest is one record.
parent={};ids={}
def find(x):
    parent.setdefault(x,x)
    while parent[x]!=x: parent[x]=parent[parent[x]]; x=parent[x]
    return x
def union(a,b):
    ra,rb=find(a),find(b)
    if ra==rb: return
    ia,ib=ids.get(ra,set()),ids.get(rb,set())
    if ia and ib and ia!=ib: return        # two different idNNN tags are two different contests
    parent[rb]=ra; ids[ra]=ia|ib
_uc=collections.defaultdict(set)
for r in rows: _uc[_urlkey(r['URL'])].add(_namekey(r['Contest Name']))
HUBS={u for u,v in _uc.items() if u and len(v)>4}   # one URL, many different contests: a hub page
rowkeys=[]
for r in rows:
    ks=[k for k in (_idtag(r['Contest Name']),(_urlkey(r['URL']) if _urlkey(r['URL']) not in HUBS else ''),_namekey(r['Contest Name'])) if k]
    rowkeys.append(ks)
    if ks:
        find(ks[0])
        t=_idtag(r['Contest Name'])
        if t: ids.setdefault(find(ks[0]),set()).add(t)
        for k in ks[1:]: union(ks[0],k)
groups=collections.OrderedDict()
for r,ks in zip(rows,rowkeys):
    if ks: groups.setdefault(find(ks[0]),[]).append(r)
by={k:g for k,g in groups.items()}   # k -> list of tracker rows (used by recalibrate.py for labels)
AUDIT=dict(tracker_rows=len(rows),raw_name_keys=len({_namekey(r['Contest Name']) for r in rows if _namekey(r['Contest Name'])}),
           unique_contests=len(groups),parse_fixed=0,expired=0,no_value=0,no_close_date=0,too_big=0,excluded_status=0,eligible=0,placeholders=0)
C=[]
for k,rs in by.items():
    last=rs[-1]; prize=' '.join(r['Prize'] for r in rs)
    v=max([val(r['Prize Value CAD']) for r in rs]+[0])
    txt=' '.join(r['Contest Name']+' '+r['Prize']+' '+r['Odds Notes']+' '+r['Notes'] for r in rs)
    n=nprz(txt); u=unit(prize,v,n)
    fixed=_old_nprz(txt)!=n   # the old parser read '$600 prizes' as 600 prizes
    cds=[r['Close Date ET'][:10] for r in rs if re.match(r'\d{4}-\d\d-\d\d',r['Close Date ET'][:10])]
    cd=dt.date.fromisoformat(max(cds)) if cds else None
    entered=any(r['Status'].lower().startswith('entered') for r in rs)
    c=cls(last['Status'],last['Skip Reason'],txt) if not entered else 'entered'
    nent=sum(r['Status'].lower().startswith('entered') for r in rs)
    nm=next((r['Contest Name'] for r in reversed(rs) if r['Contest Name'].strip()),'')
    # Frequency and "local" must not be inferred from operational Notes ("Daily HTTP", "AM Dec 1", "Re-enter daily").
    public=' '.join(r['Contest Name']+' '+r['Prize']+' '+r['Odds Notes'] for r in rs)
    daily=bool(re.search(r'\bdaily\b|per day|/day|each day|once a day|1/day',public,re.I))
    weekly=bool(re.search(r'\bweekly\b|per week|/week',public,re.I)) and not daily
    if re.search(r'\bmonthly\b',public,re.I) and not re.search(r'\bdaily\b',public,re.I):
        daily=False
    C.append(dict(k=k,v=v,u=u,n=n,cd=cd,cls=c,daily=daily,weekly=weekly,local=bool(LOCAL.search(public)),entered=entered,nent=nent,url=last['URL'],prize=prize[:300],name=nm[:60],fixed=fixed))
def p(c,model,localadj=True):
    e=next(e for m,e in TIERS[model] if c['u']*c['n']<=m) if model!='punitive' else next(e for m,e in TIERS[model] if c['v']<=m)
    if localadj and c['local'] and model!='punitive': e*=0.5
    return min(0.5,c['n']/e)
def ev(c,model,fixunit=True,localadj=True):
    if c.get('e'): T=total(c); return min(T/c['e'],0.5*T)   # placeholder with a stated entrant count
    if model=='punitive' and not fixunit: return p(c,model,False)*c['v']
    T=total(c)
    tiers=TIERS[model]
    e=next(e for m,e in tiers if T<=m)
    if localadj and c['local'] and model!='punitive': e*=0.5
    if c['daily']: e*=DMULT
    return min(T/e, 0.5*T)
SKIP=('social_only','purchase_or_member','ineligible_region','closed','dup','forced_consent')
op=[];el=[]
for c in C:
    if c['fixed']: AUDIT['parse_fixed']+=1
    if c['v']<10: AUDIT['no_value']+=1; continue                    # no known value
    if c['v']>150000: AUDIT['too_big']+=1; continue
    if not c['cd']: AUDIT['no_close_date']+=1; continue             # cannot verify it is still open
    if c['cd']<TODAY: AUDIT['expired']+=1; continue
    op.append(c)
    if c['cls'] in SKIP: AUDIT['excluded_status']+=1; continue
    el.append(c)
AUDIT['eligible']=len(el)
# "Coming soon" placeholders: modelled and shown, flagged est., never enterable.
PLACEHOLDERS=[]
_pp=os.path.join(os.path.dirname(os.path.abspath(__file__)),'placeholders.json')
if os.path.exists(_pp) and os.environ.get('PLACEHOLDERS','1')!='0':
    for ph in json.load(open(_pp)):
        c=dict(k=ph['id'],v=float(ph['value']),u=float(ph['value']),n=int(ph.get('prizes',1)),cd=None,cls='coming_soon',daily=False,weekly=False,
               local=False,entered=False,nent=0,url='',prize=ph['label'],name=ph['label'],fixed=False,e=float(ph['entrants']),placeholder=True,ph=ph)
        PLACEHOLDERS.append(c); el.append(c)
AUDIT['placeholders']=len(PLACEHOLDERS)
# re-entries available through Dec 31 / pack windows
def entries_avail(c,days):
    if c.get('placeholder'): return 1
    left=max(1,min(days,(c['cd']-TODAY).days+1))
    return left if c['daily'] else (max(1,left//7) if c['weekly'] else 1)
