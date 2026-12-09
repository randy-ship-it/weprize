import { useEffect } from 'react'
import { Link } from 'react-router-dom'

export function NotFound() {
  useEffect(() => {
    const m = document.createElement('meta')
    m.name = 'robots'
    m.content = 'noindex'
    document.head.appendChild(m)
    const prev = document.title
    document.title = 'Page not found | WePrize'
    return () => {
      m.remove()
      document.title = prev
    }
  }, [])
  return (
    <div className="max-w-xl space-y-3 py-10">
      <h1 className="text-2xl font-bold text-navy-950">Page not found</h1>
      <p className="text-sm text-slate-600">That page does not exist. Try the home page or the contest list.</p>
      <p className="flex gap-4 text-sm font-semibold">
        <Link to="/" className="text-teal-600 hover:underline">Home</Link>
        <Link to="/contests" className="text-teal-600 hover:underline">Contests</Link>
      </p>
    </div>
  )
}
