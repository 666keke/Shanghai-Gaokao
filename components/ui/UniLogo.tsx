'use client'

import { useState, type CSSProperties } from 'react'
import { useDetails } from '../../lib/data'
import { assetPath } from '../../lib/utils'

const BASE = assetPath('/logos/')

/**
 * University logo (one ~2 KB file each, lazy-loaded), or a monogram when there is none or it
 * fails to load. The monogram also shows underneath while the image arrives.
 */
export default function UniLogo({ name, size = 32 }: { name: string; size?: number }) {
  const details = useDetails()
  const position = details?.unis[name]?.l
  const [failed, setFailed] = useState(false)
  const box: CSSProperties = { width: size, height: size, fontSize: Math.round(size * 0.42) }
  const hasImage = position !== undefined && !failed

  return (
    <span aria-hidden="true" className={`uni-logo ${hasImage ? '' : 'is-fallback'}`} style={box}>
      {hasImage ? (
        <img
          src={`${BASE}${position}.webp`}
          alt=""
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setFailed(true)}
        />
      ) : (
        name.slice(0, 1)
      )}
    </span>
  )
}
