'use client'

import { TIER_COPY, type Basis, type Tier } from '../../lib/admission'
import { useCopy } from '../../contexts/LanguageContext'

/** Tier pill. An estimated tier (a “580+” group judged from nearby years) is marked “估”. */
export default function TierBadge({ tier, basis, note, className = '' }: { tier: Tier; basis?: Basis; note?: string | null; className?: string }) {
  const { zh } = useCopy()
  const copy = TIER_COPY[tier]
  return (
    <span className={`tier-badge ${className}`} data-tier={tier} title={note ?? (zh ? copy.zhDesc : copy.enDesc)}>
      <span className="tier-dot" />
      {zh ? copy.zh : copy.en}
      {basis === 'estimate' && <span className="tier-est">{zh ? '·估' : ' · est.'}</span>}
    </span>
  )
}
