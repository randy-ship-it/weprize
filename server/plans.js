/**
 * Paid plans: both are ANNUAL auto-renewing subscriptions (CAD).
 * Pack ids stay once | triple | year_round so orders, fulfillment and dashboards keep working:
 *   once       = public "All in"      ($96/yr, $8/mo equivalent)
 *   year_round = public "Year-round"  ($192/yr, $16/mo equivalent)
 *   triple     = retired from sale (existing orders still resolve; checkout rejects it)
 * Paid plans pay for our time entering contests, never for better odds.
 */
export const PLANS = {
  once: {
    pack: 'once',
    name: 'All in',
    productId: 'weprize_all_in_annual',
    lookupKey: 'weprize_all_in_annual_cad_9600',
    amountCents: 9600,
    monthlyLabel: '$8',
    yearlyLabel: '$96',
    productName: 'WePrize All in (annual)',
    description:
      'We enter you in every open free contest we can, about two dozen today, then run a fresh sweep for newly opened ones every month. One person. You pay for our time, not better odds.',
    features: [
      'Every open contest we can enter today',
      'A fresh sweep of newly opened contests every month',
      'One person, your own name and email',
    ],
  },
  year_round: {
    pack: 'year_round',
    name: 'Year-round',
    productId: 'weprize_year_round_annual',
    lookupKey: 'weprize_year_round_annual_cad_19200',
    amountCents: 19200,
    monthlyLabel: '$16',
    yearlyLabel: '$192',
    productName: 'WePrize Year-round (annual)',
    description:
      'Everything in All in, plus we enter you as each new contest opens and re-enter daily contests every day, about 150 entries a month. One person. You pay for our time, not better odds.',
    features: [
      'Everything in All in',
      'Entered as each new contest opens, not once a month',
      'Daily contests re-entered every day (about 150 entries a month)',
    ],
  },
}

export function isPaidPlan(pack) {
  return pack === 'once' || pack === 'year_round'
}

/** Text shown above the Pay button in Stripe Checkout (max 1200 chars). */
export function renewalTerms(plan) {
  return (
    `${plan.name}: CA${plan.yearlyLabel} billed once a year (${plan.monthlyLabel}/mo equivalent). ` +
    `Renews automatically every year at the same price until you cancel. Cancel anytime from your order page; ` +
    `you keep the plan to the end of the paid year. You are paying for our time entering contests, not better odds. ` +
    `No purchase necessary to enter any contest.`
  )
}

/** Optional env overrides: STRIPE_PRICE_ONCE_ANNUAL / STRIPE_PRICE_YEAR_ROUND_ANNUAL (price_...). */
const ENV_OVERRIDE = { once: 'STRIPE_PRICE_ONCE_ANNUAL', year_round: 'STRIPE_PRICE_YEAR_ROUND_ANNUAL' }
const cache = new Map()

/**
 * Resolve the yearly recurring Stripe Price for a plan: env override, else find by lookup_key,
 * else create the product + price once (idempotent via fixed product id + lookup_key).
 * Never touches or archives the legacy monthly/one-time prices.
 */
export async function resolveAnnualPrice(stripe, pack) {
  const plan = PLANS[pack]
  if (!plan) throw new Error('plan_not_found')
  const fromEnv = process.env[ENV_OVERRIDE[pack]]
  if (fromEnv) return fromEnv
  if (cache.has(pack)) return cache.get(pack)

  const found = await stripe.prices.list({ lookup_keys: [plan.lookupKey], active: true, limit: 1 })
  if (found.data[0]) {
    cache.set(pack, found.data[0].id)
    return found.data[0].id
  }

  try {
    await stripe.products.retrieve(plan.productId)
  } catch {
    await stripe.products.create({
      id: plan.productId,
      name: plan.productName,
      description: plan.description,
      marketing_features: plan.features.map((name) => ({ name })),
      statement_descriptor: 'WEPRIZE',
      metadata: { app: 'weprize', pack, billing: 'annual' },
    })
  }
  const price = await stripe.prices.create({
    product: plan.productId,
    currency: 'cad',
    unit_amount: plan.amountCents,
    recurring: { interval: 'year' },
    lookup_key: plan.lookupKey,
    nickname: `${plan.name} annual CA${plan.yearlyLabel}/yr`,
    metadata: { app: 'weprize', pack, billing: 'annual', monthly_equivalent: plan.monthlyLabel },
  })
  cache.set(pack, price.id)
  return price.id
}

/** Build Checkout Session params for an annual plan. Pure, so it is unit-testable. */
export function buildCheckoutParams({ pack, priceId, ref, email, automaticTax }) {
  const plan = PLANS[pack]
  const params = {
    mode: 'subscription',
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: `https://weprize.net/success?pack=${encodeURIComponent(pack)}&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: 'https://weprize.net/pricing',
    // Cards, Apple Pay / Google Pay and Link come from the account's dynamic payment methods: no payment_method_types.
    allow_promotion_codes: true,
    billing_address_collection: 'auto',
    metadata: { pack, billing: 'annual' },
    subscription_data: {
      description: `WePrize ${plan.name}, CA${plan.yearlyLabel}/yr`,
      metadata: { pack, billing: 'annual' },
    },
    custom_text: { submit: { message: renewalTerms(plan) } },
  }
  if (ref) params.client_reference_id = ref
  if (email) params.customer_email = email
  if (automaticTax) params.automatic_tax = { enabled: true }
  return params
}
