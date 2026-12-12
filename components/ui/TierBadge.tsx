'use client'

import { TIER_COPY, type Tier } from '../../lib/admission'
import { useCopy } from '../../contexts/LanguageContext'

export default function TierBadge({ tier, className = '' }: { tier: Tier; className?: string }) {
  const { zh } = useCopy()
  const copy = TIER_COPY[tier]
  return (
    <span className={`tier-badge ${className}`} data-tier={tier} title={zh ? copy.zhDesc : copy.enDesc}>
      <span className="tier-dot" />
      {zh ? copy.zh : copy.en}
    </span>
  )
}
