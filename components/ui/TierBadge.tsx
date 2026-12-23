'use client'

import { TIER_COPY, type Tier } from '../../lib/admission'
import { useCopy } from '../../contexts/LanguageContext'

/** Tier pill. */
export default function TierBadge({ tier, note, className = '' }: { tier: Tier; note?: string | null; className?: string }) {
  const { zh } = useCopy()
  const copy = TIER_COPY[tier]
  return (
    <span className={`tier-badge ${className}`} data-tier={tier} title={note ?? (zh ? copy.zhDesc : copy.enDesc)}>
      <span className="tier-dot" />
      {zh ? copy.zh : copy.en}
    </span>
  )
}
