/** Idempotently create the All in yearly WePrize Price (the only plan on sale). Usage: STRIPE_SECRET_KEY=sk_live_... node scripts/stripe-ensure-annual-prices.mjs */
import Stripe from 'stripe'
import { resolveAnnualPrice, PLANS, isPaidPlan } from '../server/plans.js'
if (!process.env.STRIPE_SECRET_KEY) throw new Error('Set STRIPE_SECRET_KEY')
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY)
for (const pack of Object.keys(PLANS).filter(isPaidPlan)) console.log(pack, await resolveAnnualPrice(stripe, pack))
