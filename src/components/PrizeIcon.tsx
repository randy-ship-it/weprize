import { Banknote, Bot, Car, Dumbbell, Gift, HeartPulse, Plane, Ticket, Trophy, UtensilsCrossed, Wrench, type LucideIcon } from 'lucide-react'

/** One restrained line-icon set (lucide, 1.75 stroke) for prize categories. */
export type PrizeKind = 'robot' | 'wellness' | 'fitness' | 'trip' | 'car' | 'cash' | 'tickets' | 'gear' | 'food' | 'tools' | 'top'

const ICONS: Record<PrizeKind, LucideIcon> = {
  robot: Bot,
  wellness: HeartPulse,
  fitness: Dumbbell,
  trip: Plane,
  car: Car,
  cash: Banknote,
  tickets: Ticket,
  gear: Gift,
  food: UtensilsCrossed,
  tools: Wrench,
  top: Trophy,
}

export const REEL_KINDS: PrizeKind[] = ['wellness', 'fitness', 'trip', 'cash', 'gear', 'car', 'tickets', 'top']

export function asKind(k: string | undefined): PrizeKind {
  return k && k in ICONS ? (k as PrizeKind) : 'top'
}

export function PrizeIcon({ kind, className = 'h-5 w-5' }: { kind: PrizeKind | string; className?: string }) {
  const Icon = ICONS[asKind(kind)]
  return <Icon className={className} strokeWidth={1.75} aria-hidden="true" />
}
