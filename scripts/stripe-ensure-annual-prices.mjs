/** Idempotently create the two yearly WePrize Prices. Usage: STRIPE_SECRET_KEY=sk_live_... node scripts/stripe-ensure-annual-prices.mjs */
import Stripe from 'stripe'
import { resolveAnnualPrice, PLANS } from '../server/plans.js'
if (!process.env.STRIPE_SECRET_KEY) throw new Error('Set STRIPE_SECRET_KEY')
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY)
for (const pack of Object.keys(PLANS)) console.log(pack, await resolveAnnualPrice(stripe, pack))
