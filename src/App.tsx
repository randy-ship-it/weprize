import { lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom'
import { Layout } from './components/Layout'
import { Home } from './pages/Home'
const Contests = lazy(() => import('./pages/Contests').then((m) => ({ default: m.Contests })))
const ContestDetail = lazy(() => import('./pages/ContestDetail').then((m) => ({ default: m.ContestDetail })))
const Exclusives = lazy(() => import('./pages/Exclusives').then((m) => ({ default: m.Exclusives })))
const HowItWorks = lazy(() => import('./pages/HowItWorks').then((m) => ({ default: m.HowItWorks })))
const Pricing = lazy(() => import('./pages/Pricing').then((m) => ({ default: m.Pricing })))
const Waitlist = lazy(() => import('./pages/Waitlist').then((m) => ({ default: m.Waitlist })))
const Submit = lazy(() => import('./pages/Submit').then((m) => ({ default: m.Submit })))
const Methodology = lazy(() => import('./pages/Methodology').then((m) => ({ default: m.Methodology })))
const Terms = lazy(() => import('./pages/LegalDocs').then((m) => ({ default: m.Terms })))
const Privacy = lazy(() => import('./pages/LegalDocs').then((m) => ({ default: m.Privacy })))
const Disclaimer = lazy(() => import('./pages/LegalDocs').then((m) => ({ default: m.Disclaimer })))
const Rules = lazy(() => import('./pages/LegalDocs').then((m) => ({ default: m.Rules })))
const Business = lazy(() => import('./pages/Business').then((m) => ({ default: m.Business })))
const Partner = lazy(() => import('./pages/Partner').then((m) => ({ default: m.Partner })))
const NotFound = lazy(() => import('./pages/NotFound').then((m) => ({ default: m.NotFound })))
const Profiles = lazy(() => import('./pages/Profiles').then((m) => ({ default: m.Profiles })))
const Agents = lazy(() => import('./pages/Agents').then((m) => ({ default: m.Agents })))
const Success = lazy(() => import('./pages/Success').then((m) => ({ default: m.Success })))
const Onboarding = lazy(() => import('./pages/Onboarding').then((m) => ({ default: m.Onboarding })))
const Dashboard = lazy(() => import('./pages/Dashboard').then((m) => ({ default: m.Dashboard })))
const Order = lazy(() => import('./pages/Order').then((m) => ({ default: m.Order })))
const QrStickers = lazy(() => import('./pages/QrStickers').then((m) => ({ default: m.QrStickers })))
const QrB2b = lazy(() => import('./pages/QrB2b').then((m) => ({ default: m.QrB2b })))
const RefLanding = lazy(() => import('./pages/RefLanding').then((m) => ({ default: m.RefLanding })))
const Jackpot = lazy(() => import('./pages/Jackpot').then((m) => ({ default: m.Jackpot })))
const Partners = lazy(() => import('./pages/Partners').then((m) => ({ default: m.Partners })))
const Featured = lazy(() => import('./pages/Featured').then((m) => ({ default: m.Featured })))

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="fd" element={<Partner variant="fd" />} />
        <Route path="embed" element={<Partner variant="embed" />} />
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="contests" element={<Contests />} />
          <Route path="contests/:slug" element={<ContestDetail />} />
          <Route path="prizes" element={<Navigate to="/contests" replace />} />
          <Route path="what-you-could-win" element={<Navigate to="/prizes" replace />} />
          <Route path="exclusives" element={<Exclusives />} />
          <Route path="how-it-works" element={<HowItWorks />} />
          <Route path="pricing" element={<Pricing />} />
          <Route path="success" element={<Success />} />
          <Route path="onboarding" element={<Onboarding />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="order/:token" element={<Order />} />
          <Route path="waitlist" element={<Waitlist />} />
          <Route path="submit" element={<Submit />} />
          <Route path="methodology" element={<Methodology />} />
          <Route path="advertise" element={<Navigate to="/business" replace />} />
          <Route path="business" element={<Business />} />
          <Route path="rules" element={<Rules />} />
          <Route path="terms" element={<Terms />} />
          <Route path="privacy" element={<Privacy />} />
          <Route path="disclaimer" element={<Disclaimer />} />
          <Route path="profiles" element={<Profiles />} />
          <Route path="for-agents" element={<Agents />} />
          <Route path="c/:slug" element={<LegacyContestRedirect />} />
          <Route path="filters" element={<Navigate to="/contests" replace />} />
          <Route path="qr" element={<QrStickers />} />
          <Route path="stickers" element={<QrStickers />} />
          <Route path="qr/b2b" element={<QrB2b />} />
          <Route path="r/:code" element={<RefLanding />} />
          <Route path="jackpot" element={<Jackpot />} />
          <Route path="partners" element={<Partners />} />
          <Route path="featured/:slug" element={<Featured />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

function LegacyContestRedirect() {
  const { slug } = useParams()
  return <Navigate to={slug ? `/contests/${slug}` : '/contests'} replace />
}
