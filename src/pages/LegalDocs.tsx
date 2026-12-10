import { Link } from 'react-router-dom'

import { ADDRESS, ELIGIBILITY } from '../lib/org'

const UPDATED = 'Last updated December 9, 2026.'

function Shell({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold text-navy-950">{title}</h1>
      {note ? <p className="text-xs text-slate-500">{note}</p> : null}
      <div className="card-surface space-y-3 rounded-2xl p-5 text-sm leading-relaxed text-slate-600">{children}</div>
      <Link to="/" className="text-sm text-teal-600 hover:underline">Home</Link>
    </div>
  )
}
const H = ({ children }: { children: React.ReactNode }) => <h2 className="pt-2 text-base font-semibold text-navy-950">{children}</h2>

export function Rules() {
  return (
    <Shell title="WePrize rules" note={UPDATED}>
      <H>Who we are</H>
      <p>
        WePrize is a brand of Silver Birch Growth Inc., {ADDRESS}. Contact: hello@weprize.net.
      </p>
      <H>What we do</H>
      <p>
        We enter free third-party contests for members, using the member&apos;s own details and consent. We do not run those contests. The
        sponsor&apos;s official rules govern every contest, including who can enter, how many times, and how winners are chosen. Where
        the sponsor&apos;s rules and these rules differ, the sponsor&apos;s rules win. We cannot influence who wins.
      </p>
      <H>No purchase necessary</H>
      <p>
        No purchase is necessary to enter any contest, and no purchase improves your chances. A free way to enter is always available: free
        entry through WePrize from the home page, and the free alternate method of entry in each sponsor&apos;s official rules, which you can
        use directly on the sponsor&apos;s own page through the rules link shown beside each entry button. Paid plans, when offered, pay for
        our time and effort, never for better odds.
      </p>
      <H>Who can enter</H>
      <p>
        <strong className="text-navy-950">{ELIGIBILITY}</strong> Residents of Quebec cannot use WePrize for now.
      </p>
      <p>
        You must be at least the age of majority in your province, territory or state of residence. Each contest also sets its own
        eligibility, and some exclude residents of certain places. Check the sponsor&apos;s rules.
      </p>
      <H>Contests run by WePrize</H>
      <p>
        If WePrize runs its own contest, official rules for that contest will be posted with it, including the prizes, the entry period,
        how winners are selected and how the odds are determined. Before being declared a winner of any contest run by WePrize, a selected
        entrant must first correctly answer, without assistance of any kind, a time-limited mathematical skill-testing question. A
        selected entrant who does not answer it correctly will not be awarded a prize.
      </p>
      <H>Estimates</H>
      <p>Any odds or value figures we show are estimates, not guarantees.</p>
      <H>Contact</H>
      <p>hello@weprize.net. WePrize, a Silver Birch Growth Inc. brand, {ADDRESS}.</p>
      <p>
        See also our <Link to="/terms" className="text-teal-600 hover:underline">Terms</Link> and{' '}
        <Link to="/privacy" className="text-teal-600 hover:underline">Privacy</Link>.
      </p>
    </Shell>
  )
}

export function Terms() {
  return (
    <Shell title="Terms" note={UPDATED}>
      <p>
        WePrize is a brand of Silver Birch Growth Inc., {ADDRESS}. By using weprize.net you agree to these terms and to our{' '}
        <Link to="/rules" className="text-teal-600 hover:underline">rules</Link> and{' '}
        <Link to="/privacy" className="text-teal-600 hover:underline">privacy policy</Link>.
      </p>
      <H>What WePrize is</H>
      <p>
        A Canada and US free-contest board and an optional paid time-saving service that enters free contests for you. WePrize is open to
        residents of Canada (excluding Quebec) and the US. Contests stay free to enter. Any fee is for our time, not for better odds, and we cannot influence who wins. Sponsor rules always govern.
      </p>
      <H>Personal use</H>
      <p>
        One personal profile per member. You may enter on behalf of a friend only with their consent and their real identity. Assist stops
        before any CAPTCHA or one-time code, which only you can complete.
      </p>
      <H>Paid plans</H>
      <p>
        Where a paid plan is open, the price and renewal terms are shown before checkout. You can cancel any time. A paid plan is not
        required to enter any contest. We may pause or refuse use that looks like bulk or abusive entering.
      </p>
      <H>Estimates and no guarantees</H>
      <p>Estimates are not guarantees. Contests can close, change or be withdrawn by the sponsor. We do not promise a prize or a return.</p>
      <H>Contact</H>
      <p>hello@weprize.net, {ADDRESS}.</p>
    </Shell>
  )
}

export function Privacy() {
  return (
    <Shell title="Privacy" note={UPDATED}>
      <p>
        This policy covers weprize.net. WePrize is a brand of Silver Birch Growth Inc., {ADDRESS}. Contact for any privacy request:
        hello@weprize.net.
      </p>
      <H>What we collect and why</H>
      <ul className="list-disc space-y-1 pl-5">
        <li>Email address: to enter you in the contest you pick, to email you about it, and for the waitlist or alerts you ask for.</li>
        <li>Contest choice and entry status: to carry out your entry requests.</li>
        <li>Details you give us to enter contests for you (for example name and mailing address on a paid plan): only to complete those entries.</li>
        <li>Optional survey answers (interests, province or state, age band): to pick contests that fit you.</li>
        <li>Basic visit and conversion events and where you came from (for example a partner link or campaign tag): to see what works and to report on partner traffic.</li>
        <li>Payment details are handled by our payment processor. We do not store card numbers.</li>
      </ul>
      <H>Consent and sharing</H>
      <p>
        <strong className="text-navy-950">
          We share your personal information only with your explicit opt-in consent. We never sell your personal information without your
          consent.
        </strong>
      </p>
      <p>
        We ask for your consent with an unticked box before we use your email to enter you or email you. Sharing survey answers and your
        email with sponsors and advertisers is a separate, optional opt-in that is never ticked for you. If you opt in, we may share with
        these categories: consumer brands, retail, travel, financial services, and health and wellness. We store the exact consent text, the
        time and the version you agreed to. If you do not opt in, we do not share your personal information with sponsors or advertisers.
      </p>
      <p>
        We also use service providers to run the site: hosting, database, email delivery and payments. They process data only on our behalf, under
        contract, and may not use it for their own purposes. If we run a partner link (for example from a partner app), we may tell that partner that a signup, entry,
        survey opt-in or purchase happened, using an anonymous partner id and campaign id, not your email.
      </p>
      <H>Withdrawing consent</H>
      <p>
        Email hello@weprize.net any time to withdraw consent, stop sharing, or ask us to delete your data. Every marketing email also has an
        unsubscribe link, and we act on it within 10 business days.
      </p>
      <H>Retention</H>
      <p>
        We keep personal information only as long as we need it for the purposes above or as the law requires. After that we delete it or
        make it anonymous. If you ask us to delete your data, we do so unless the law requires us to keep it.
      </p>
      <H>Email (CASL)</H>
      <p>
        Commercial emails come from WePrize, a Silver Birch Growth Inc. brand, {ADDRESS}, hello@weprize.net. You can unsubscribe from any
        message.
      </p>
    </Shell>
  )
}

export function Disclaimer() {
  return (
    <Shell title="Disclaimer" note="Estimates only.">
      <p>All expected-value figures are ESTIMATES. They are not a customer outcome promise and not a guarantee.</p>
      <p>
        We do not claim guaranteed returns, or that we enter everything. Dead links drop from the estimates. Contests are free; any fee is for
        research and time only.
      </p>
      <p>
        One personal profile; friends only with consent. See{' '}
        <Link to="/methodology" className="text-teal-600 hover:underline">methodology</Link> and{' '}
        <Link to="/rules" className="text-teal-600 hover:underline">rules</Link>.
      </p>
    </Shell>
  )
}
