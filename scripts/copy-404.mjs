// Unknown URLs: Vercel serves dist/404.html with a real 404 status. It is the SPA shell, so the app renders its Page not found screen.
import { copyFileSync } from 'node:fs'
copyFileSync('dist/index.html', 'dist/404.html')
console.log('wrote dist/404.html')
