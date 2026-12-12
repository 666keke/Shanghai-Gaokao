import { HelpCircle, MinusCircle, Scale, ShieldCheck, Flame, type LucideIcon } from 'lucide-react'
import type { Tier } from '../../lib/admission'

export const TIER_ICON: Record<Tier, LucideIcon> = {
  possiblySafe: HelpCircle,
  safe: ShieldCheck,
  moderate: Scale,
  risky: Flame,
  notAdmitted: MinusCircle,
}

export default function TierIcon({ tier, className = 'h-4 w-4' }: { tier: Tier; className?: string }) {
  const Icon = TIER_ICON[tier]
  return <Icon className={className} aria-hidden="true" />
}
