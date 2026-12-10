// Generates the static, crawlable answer pages in public/<slug>/index.html.
// Run: node scripts/gen-seo-pages.mjs   (output is committed; no build step needed)
// Numbers in STATS come from the contest tracker (see STATS.source). Update them with the tracker, never invent them.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const SITE = 'https://weprize.net'
const MODIFIED = '2026-12-04'
const NPN = 'No purchase necessary. Odds vary.'

const STATS = {
  asOf: 'December 4, 2026',
  since: 'September 13, 2026',
  source: 'WePrize contest tracker (tracker.csv), counted Dec 4, 2026',
  pagesReviewed: 1539,
  pagesEntered: 233,
  pagesEnteredPct: 15,
  closed: 345,
  ineligible: 100,
  needPurchase: 24,
  entries: 547,
  entryDays: 68,
  distinctContests: 324,
  repeatContests: 68,
}
const n = (v) => v.toLocaleString('en-CA')

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const strip = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim()

const GUIDES = [
  ['/free-contest-entry-service-canada', 'Free contest entry service in Canada'],
  ['/does-a-contest-entry-service-work', 'Does a contest entry service work?'],
  ['/humanoid-for-home-contest', 'Humanoid for Home contest'],
]

const statsTable = `
<table>
  <thead><tr><th scope="col">What we counted</th><th scope="col">Number</th></tr></thead>
  <tbody>
    <tr><td>Distinct contest pages reviewed since ${STATS.since}</td><td>${n(STATS.pagesReviewed)}</td></tr>
    <tr><td>Pages where an entry was filed</td><td>${n(STATS.pagesEntered)} (about ${STATS.pagesEnteredPct}%)</td></tr>
    <tr><td>Already closed when we got to them</td><td>${n(STATS.closed)}</td></tr>
    <tr><td>Not eligible (region, membership or similar)</td><td>${n(STATS.ineligible)}</td></tr>
    <tr><td>Needed a purchase (we skip these)</td><td>${n(STATS.needPurchase)}</td></tr>
    <tr><td>Dated entries logged, ${STATS.since} to December 3, 2026</td><td>${n(STATS.entries)} across ${n(STATS.distinctContests)} contests on ${STATS.entryDays} different days</td></tr>
    <tr><td>Contests we entered more than once (daily-entry contests)</td><td>${n(STATS.repeatContests)}</td></tr>
  </tbody>
</table>
<p class="small">Source: ${esc(STATS.source)}. The rest of the pages were blocked by something like a captcha, a social-media step, an account login or a form that would not load, or were still queued. The tracker logs entries, not draw results, so we do not publish a win rate. We do not have one.</p>`

const PAGES = [
  {
    slug: 'free-contest-entry-service-canada',
    title: 'Free contest entry service in Canada: how WePrize works',
    h1: 'Free contest entry service in Canada',
    desc: 'WePrize is a Canadian service that fills in free contest entries for you. How it works, what it costs, what it cannot do, and real numbers from our entry tracker. No purchase necessary. Odds vary.',
    answer: `<strong>WePrize is a free contest entry service for Canada.</strong> We find free contests, fill in the entry forms for you, and keep a receipt for each one. Browsing contests and a first round of 12 matched entries cost nothing. An optional plan, All in, is $8 a month billed $96 a year, and it pays for our time, not better odds. We cannot influence who wins. ${NPN}`,
    body: `
<h2>How it works</h2>
<ol>
  <li><strong>Tell us the basics once.</strong> Name, email and province, so we can match you to contests you are allowed to enter.</li>
  <li><strong>We match free contests.</strong> The free first round matches 12 open contests. Contests that need a purchase are skipped.</li>
  <li><strong>We file the entries.</strong> A contest counts as entered only when your order shows a receipt.</li>
  <li><strong>You do the parts only you can do.</strong> Some contests need a code or a captcha from you. We flag those and never solve them for you.</li>
</ol>
<p>Watch the short walkthrough on <a href="${SITE}/how-it-works">How it works</a>.</p>

<h2>What it costs</h2>
<ul>
  <li><strong>Free:</strong> browse the contest feed and claim a first round of 12 matched entries.</li>
  <li><strong>All in, $8 a month billed $96 a year:</strong> every contest we can enter for you automatically, about 6 to 15 a month, for one person. Cancel anytime. Your $96 a year is the most you spend.</li>
</ul>
<p>Every contest on WePrize is free to enter. The plan pays for the computing time it takes to enter contests in the background. It does not buy better odds or a bigger chance to win.</p>

<h2>What a contest entry service cannot do</h2>
<ul>
  <li>It cannot pick winners or raise your odds in a random draw.</li>
  <li>It cannot enter contests that are closed, outside your region, or that need a purchase.</li>
  <li>It does not solve captchas or verification codes for you.</li>
  <li>It cannot promise a prize. Nobody honestly can.</li>
</ul>

<h2>Real numbers from our tracker</h2>
<p>These are counts from our own entry tracker as of ${STATS.asOf}, not projections.</p>
${statsTable}

<h2>Who it suits</h2>
<p>People in Canada who like entering free contests but do not want to spend evenings filling in forms and tracking deadlines. If you enjoy entering by hand, you do not need a service. Check the rules of any contest you enter: some limit entries to one per person, some require entrants to enter themselves, and eligibility varies by province.</p>`,
    faq: [
      ['Is there a free contest entry service in Canada?', `Yes. WePrize is free to browse, and the first round of 12 matched contest entries is free. The optional All in plan is $8 a month billed $96 a year. ${NPN}`],
      ['Do I have to pay to enter the contests?', 'No. Every contest we list is free to enter. We skip contests that require a purchase. Any plan fee pays for our time, not for the entry.'],
      ['Does paying WePrize improve my odds?', 'No. Odds depend on the contest: how many prizes there are and how many people enter. Paying for All in does not change them. We cannot influence who wins.'],
      ['Which provinces does it cover?', 'WePrize is open to residents of Canada (excluding Quebec) and the US. Each contest also has its own eligibility, and some exclude other provinces or states. We match you to contests you are eligible for.'],
      ['Does WePrize solve captchas for me?', 'No. When a contest needs a captcha or a code, we flag it and you complete that step.'],
      ['Can I win a prize?', `Someone wins every contest, but we cannot promise you will. The numbers above show how many entries we have filed, not how many prizes you will win. ${NPN}`],
    ],
    related: ['/does-a-contest-entry-service-work', '/humanoid-for-home-contest'],
  },
  {
    slug: 'does-a-contest-entry-service-work',
    title: 'Does a contest entry service work? An honest answer',
    h1: 'Does a contest entry service work?',
    desc: 'A contest entry service can save you hours of form-filling. It cannot raise your odds or promise a win. Here is an honest answer, with real counts from our own entry tracker. No purchase necessary. Odds vary.',
    answer: `<strong>It works at saving time. It does not work at guaranteeing wins.</strong> A contest entry service can fill in forms, keep receipts and track deadlines for you. It cannot change the odds of a random draw, and nobody can honestly promise you a prize. If a service promises wins, walk away. ${NPN}`,
    body: `
<h2>What "work" can honestly mean</h2>
<ul>
  <li><strong>Time saved: yes.</strong> Most free contests take a few minutes each, and many let you enter every day. A service does that typing for you.</li>
  <li><strong>Entries filed: yes, with limits.</strong> Many forms can be filled in automatically. Others need a captcha, a login, a code or a social-media step that only you can do.</li>
  <li><strong>Winning: not guaranteed.</strong> Winners are chosen by the contest sponsor, usually by random draw. More entries means more chances, but each chance is small.</li>
</ul>

<h2>How the odds really work</h2>
<p>Your odds in a draw depend on how many prizes there are and how many people enter. A contest with 100 prizes is very different from one with a single trip. Daily-entry contests give you another chance each day, but every chance is still a draw. Odds vary by contest, and sponsors often do not publish how many people entered.</p>
<p>Most Canadian contests also ask winners to answer a skill-testing question before they can claim a prize.</p>

<h2>What our own tracker shows</h2>
<p>Here is what happened when we actually entered contests. These are counts as of ${STATS.asOf}.</p>
${statsTable}
<p>The takeaway: only about ${STATS.pagesEnteredPct}% of the contest pages we looked at ended in an entry. Many were closed, ineligible, or needed something a bot should not do for you. A service is useful, but it is not a firehose.</p>

<h2>What to look for in a service</h2>
<ul>
  <li>Contests are free to enter, and you only pay for the service's time.</li>
  <li>A clear price cap, so you know the most you can spend.</li>
  <li>Receipts showing which contests were entered.</li>
  <li>No promises of prizes, "guaranteed winners" or "better odds for a fee".</li>
  <li>Honest limits: it tells you which contests need you to step in.</li>
</ul>
<p>WePrize is built around those points. The plan is $8 a month billed $96 a year. See <a href="${SITE}/methodology">our methodology</a> for how we estimate value, and read <a href="${SITE}/free-contest-entry-service-canada">how WePrize works</a>.</p>`,
    faq: [
      ['Does a contest entry service work?', `It works for saving time and filing entries. It does not raise your odds or guarantee a win. ${NPN}`],
      ['Can a service guarantee I will win?', 'No. Winners are chosen by the contest sponsor, usually at random. Any service that guarantees a win is not being honest.'],
      ['Are contest entry services legal in Canada?', 'Entering free contests is legal. Individual contests set their own rules, and some require entrants to enter themselves or limit entries to one per person. Read the rules of each contest.'],
      ['Is it worth paying for a contest entry service?', 'It is worth it only if your time is worth more than the fee. A good service caps what you can spend and does not claim the fee improves your odds.'],
      ['How many contests does WePrize actually enter?', `As of ${STATS.asOf}, our tracker shows ${n(STATS.entries)} dated entries across ${n(STATS.distinctContests)} contests since ${STATS.since}. That counts entries, not wins.`],
      ['Do you publish a win rate?', 'No. Our tracker logs entries, not draw results, so we do not have a win rate to publish.'],
    ],
    related: ['/free-contest-entry-service-canada', '/humanoid-for-home-contest'],
  },
  {
    slug: 'humanoid-for-home-contest',
    title: 'Humanoid for Home contest: 12 months with a home humanoid robot',
    h1: 'Humanoid for Home: 12 months with a home humanoid robot',
    desc: 'Humanoid for Home is a planned WePrize contest presented by Scale Health: 12 months with a home humanoid robot. Entry is not open yet and official rules are pending. No purchase necessary. Odds vary.',
    answer: `<strong>Humanoid for Home is a planned WePrize contest, presented by Scale Health. The prize is 12 months with a home humanoid robot (pre-order).</strong> It is coming soon and is not open for entry yet. Official rules are pending, so there are no entry dates, eligibility terms or draw date to share today. A free way to enter is planned for when it opens. ${NPN}`,
    body: `
<h2>Contest facts</h2>
<table>
  <tbody>
    <tr><th scope="row">Contest</th><td>Humanoid for Home</td></tr>
    <tr><th scope="row">Presented by</th><td><a href="https://scalehealth.ca" rel="noopener">Scale Health</a> with WePrize</td></tr>
    <tr><th scope="row">Prize</th><td>12 months with a home humanoid robot (pre-order)</td></tr>
    <tr><th scope="row">Status</th><td>Coming soon. Not open for entry. Rules pending.</td></tr>
    <tr><th scope="row">Cost to enter</th><td>Free. A free-entry path is planned for when the contest opens. ${NPN}</td></tr>
    <tr><th scope="row">Entry dates, eligibility, draw date, number of prizes</th><td>To be published with the official rules</td></tr>
  </tbody>
</table>

<h2>How to enter</h2>
<p>Entry is not open yet. When it opens, this page will show the official rules and the free way to enter, and the contest will appear on the <a href="${SITE}/exclusives">WePrize partner contests page</a>.</p>

<h2>About the odds</h2>
<p>We have not set the number of prizes or published the rules, so we cannot give odds. Odds will depend on how many people enter. Any estimate we show elsewhere on WePrize for this contest is a placeholder, not a promise. We cannot influence who wins.</p>

<h2>Meanwhile: other free contests</h2>
<p>WePrize lists and enters real, open free contests across Canada. See the <a href="${SITE}/contests">contest feed</a>, or read <a href="${SITE}/free-contest-entry-service-canada">how WePrize works</a>.</p>`,
    faq: [
      ['What is the Humanoid for Home contest?', `It is a planned WePrize contest presented by Scale Health. The prize is 12 months with a home humanoid robot (pre-order). ${NPN}`],
      ['Is the Humanoid for Home contest open for entry?', 'Not yet. It is coming soon and the official rules are pending.'],
      ['How much does it cost to enter?', 'Nothing. A free way to enter is planned for when the contest opens. No purchase necessary.'],
      ['Who is eligible?', 'Eligibility will be set in the official rules, which are not published yet.'],
      ['When is the draw?', 'There is no draw date yet. It will be published with the official rules.'],
      ['Who is Scale Health?', 'Scale Health is the presenting partner for this contest. See scalehealth.ca for details about them.'],
    ],
    related: ['/free-contest-entry-service-canada', '/does-a-contest-entry-service-work'],
    noEvent: true,
  },
]

const CSS = `
:root{--navy:#0B1220;--teal:#0A7C5A;--ice:#F8FAFB;--slate:#475569;--line:#E6E9EE}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;font:16px/1.65 Inter,system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:var(--navy);background:#fff}
a{color:var(--teal);text-underline-offset:2px}a:hover{color:var(--navy)}
header.site{border-bottom:1px solid var(--line);padding:14px 20px}
header.site .in,main,footer .in{max-width:760px;margin:0 auto}
header.site a.logo{font-weight:800;color:var(--navy);text-decoration:none;font-size:20px;letter-spacing:-.02em}
main{padding:32px 20px 24px}
h1{font-size:clamp(1.9rem,6vw,2.7rem);line-height:1.1;letter-spacing:-.02em;margin:0 0 18px}
h2{font-size:1.35rem;margin:36px 0 10px;letter-spacing:-.01em}
.answer{background:#ECF7F2;border:1px solid #cfe8dd;border-radius:14px;padding:16px 18px;font-size:1.05rem;margin:0 0 8px}
.meta{font-size:.8rem;color:var(--slate);margin:10px 0 0}
ul,ol{padding-left:22px}li{margin:6px 0}
table{border-collapse:collapse;width:100%;margin:12px 0;font-size:.95rem}
th,td{border:1px solid var(--line);padding:9px 11px;text-align:left;vertical-align:top}
thead th{background:var(--ice)}tbody th{background:var(--ice);width:34%}
.small{font-size:.82rem;color:var(--slate)}
details{border:1px solid var(--line);border-radius:12px;padding:12px 16px;margin:10px 0}
summary{cursor:pointer;font-weight:600}
details p{margin:8px 0 0}
.cta{margin:36px 0 8px;padding:22px;border-radius:16px;background:var(--navy);color:#fff}
.cta h2{margin:0 0 6px;color:#fff}.cta p{margin:0 0 14px;color:#cbd5e1}
.btn{display:inline-block;border-radius:999px;padding:12px 22px;font-weight:700;text-decoration:none;margin:0 8px 8px 0}
.btn.p{background:var(--teal);color:#fff}.btn.g{background:#fff;color:var(--navy)}
.npn{font-weight:600}
footer{border-top:1px solid var(--line);margin-top:32px;padding:24px 20px 40px;font-size:.85rem;color:var(--slate)}
footer nav a{display:inline-block;margin:0 14px 6px 0}
`

function jsonld(p) {
  const url = `${SITE}/${p.slug}`
  const faq = {
    '@type': 'FAQPage',
    '@id': `${url}#faq`,
    mainEntity: p.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  }
  const page = {
    '@type': 'WebPage',
    '@id': `${url}#page`,
    url,
    name: p.title,
    description: p.desc,
    inLanguage: 'en-CA',
    datePublished: MODIFIED,
    dateModified: MODIFIED,
    isPartOf: { '@id': `${SITE}/#website` },
    publisher: { '@id': `${SITE}/#org` },
    primaryImageOfPage: { '@type': 'ImageObject', url: `${SITE}/og-home.png` },
  }
  const crumbs = {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'WePrize', item: `${SITE}/` },
      { '@type': 'ListItem', position: 2, name: p.h1, item: url },
    ],
  }
  const graph = [
    { '@type': 'Organization', '@id': `${SITE}/#org`, name: 'WePrize', url: `${SITE}/` },
    { '@type': 'WebSite', '@id': `${SITE}/#website`, url: `${SITE}/`, name: 'WePrize', publisher: { '@id': `${SITE}/#org` } },
    page,
    crumbs,
    faq,
  ]
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2)
}

function render(p) {
  const url = `${SITE}/${p.slug}`
  const faqHtml = p.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n')
  const related = p.related
    .map((s) => `<li><a href="${SITE}${s}">${esc(GUIDES.find((g) => g[0] === s)[1])}</a></li>`)
    .join('')
  const foot = [
    ['/', 'Home'],
    ['/how-it-works', 'How it works'],
    ['/pricing', 'Pricing'],
    ['/contests', 'Contest feed'],
    ['/methodology', 'Methodology'],
    ...GUIDES,
    ['/rules', 'Rules'],
    ['/terms', 'Terms'],
    ['/privacy', 'Privacy'],
    ['/disclaimer', 'Disclaimer'],
  ]
    .map(([h, l]) => `<a href="${h}">${esc(l)}</a>`)
    .join('\n')
  return `<!doctype html>
<html lang="en-CA">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)} | WePrize</title>
<meta name="description" content="${esc(p.desc)}">
<meta name="robots" content="index, follow, max-snippet:-1">
<link rel="canonical" href="${url}">
<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<meta property="og:type" content="article">
<meta property="og:site_name" content="WePrize">
<meta property="og:locale" content="en_CA">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.desc)}">
<meta property="og:image" content="${SITE}/og-home.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(p.title)}">
<meta name="twitter:description" content="${esc(p.desc)}">
<meta name="twitter:image" content="${SITE}/og-home.png">
<link rel="alternate" type="text/plain" title="llms.txt" href="/llms.txt">
<style>${CSS}</style>
<script type="application/ld+json">
${jsonld(p)}
</script>
</head>
<body>
<header class="site"><div class="in"><a class="logo" href="/">WePrize</a></div></header>
<main>
<h1>${esc(p.h1)}</h1>
<p class="answer">${p.answer}</p>
<p class="meta">Updated ${STATS.asOf}. WePrize, Canada. ${NPN}</p>
${p.body}
<h2>Frequently asked questions</h2>
${faqHtml}
<section class="cta">
<h2>${p.noEvent ? 'Want to enter free contests now?' : 'Start with the free round'}</h2>
<p>${p.noEvent ? 'Browse the free contests that are open today.' : 'Get a first round of 12 matched free contest entries.'} <span class="npn">${NPN}</span></p>
<a class="btn p" href="/#free">Get free entries</a><a class="btn g" href="/contests">Browse free contests</a>
</section>
<h2>Related</h2>
<ul>${related}<li><a href="${SITE}/how-it-works">How it works</a></li></ul>
<p class="small">Estimates are not guarantees. We cannot influence who wins. Contests are free to enter; any fee pays for our time, not better odds. Not affiliated with any contest sponsor unless stated.</p>
</main>
<footer><div class="in"><nav aria-label="Footer">
${foot}
</nav><p>${NPN}</p><p>WePrize is open to residents of Canada (excluding Quebec) and the US.</p><p>WePrize, a Silver Birch Growth Inc. brand, Unit 777, 2255B Queen St E, Toronto ON M4E 1G3</p></div></footer>
</body>
</html>
`
}

for (const p of PAGES) {
  const dir = join(ROOT, 'public', p.slug)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'index.html'), render(p))
  console.log('wrote', p.slug, strip(p.answer).length, 'char answer')
}
export { PAGES, GUIDES, SITE, NPN, STATS }
