// Unknown URLs: Vercel serves dist/404.html with a real 404 status. It is the SPA shell, so the app renders its Page not found screen.
// Contest detail pages: contests are bundled from src/data/contests.json at build time (the detail page reads only that file),
// so we write one SPA shell per known slug to dist/contests/<slug>/index.html. vercel.json rewrites /contests/:slug to that file:
// a known slug returns 200, an unknown slug has no file and gets the 404 page with a real 404 status.
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs'

copyFileSync('dist/index.html', 'dist/404.html')
const contests = JSON.parse(readFileSync('src/data/contests.json', 'utf8'))
let n = 0
for (const c of contests) {
  const slug = String(c.slug || '')
  if (!/^[a-z0-9][a-z0-9-]{0,199}$/.test(slug)) continue
  mkdirSync(`dist/contests/${slug}`, { recursive: true })
  copyFileSync('dist/index.html', `dist/contests/${slug}/index.html`)
  n++
}
console.log(`wrote dist/404.html and ${n} contest shells`)
