'use client'

import type { CSSProperties } from 'react'
import { useDetails } from '../../lib/data'
import { assetPath } from '../../lib/utils'

const SPRITE = assetPath('/univ_logos.webp')

/** University logo from the shared sprite, or a monogram when none exists. */
export default function UniLogo({ name, size = 32 }: { name: string; size?: number }) {
  const details = useDetails()
  const position = details?.unis[name]?.l
  const box: CSSProperties = { width: size, height: size }

  if (details && position !== undefined) {
    const { cols, rows } = details.logo
    const col = position % cols
    const row = Math.floor(position / cols)
    return (
      <span
        aria-hidden="true"
        className="uni-logo"
        style={{
          ...box,
          backgroundImage: `url(${SPRITE})`,
          backgroundSize: `${cols * size}px ${rows * size}px`,
          backgroundPosition: `${-col * size}px ${-row * size}px`,
        }}
      />
    )
  }

  return (
    <span aria-hidden="true" className="uni-logo is-fallback" style={{ ...box, fontSize: Math.round(size * 0.42) }}>
      {name.slice(0, 1)}
    </span>
  )
}
