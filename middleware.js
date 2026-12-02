/** Return a real 404 for retired public briefs (SPA catch-all would otherwise serve index.html). */
export default function middleware(request) {
  const { pathname } = new URL(request.url)
  if (pathname === '/GROK-DAILY.md' || pathname === '/llms-weprize-founder.txt') {
    return new Response('Not Found\n', {
      status: 404,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    })
  }
}
