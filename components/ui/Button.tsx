'use client'

import type { ReactNode } from 'react'
import { GlassButton, type GlassButtonProps } from '@/components/liquid-glass'

type Variant = 'primary' | 'outline'

// Most buttons stand on a flat page, where clear glass would read as a grey pill, so they are
// tinted: ink for the main action, white for the rest.
const LOOK: Record<Variant, string> = {
  primary: 'bg-ink text-white',
  outline: 'bg-white text-ink',
}

export type ButtonProps = Omit<GlassButtonProps, 'material' | 'tint'> & { variant?: Variant; children?: ReactNode }

/** The site's glass button. `selected` states pass `variant="primary"` with `aria-pressed`. */
export default function Button({ variant = 'outline', className = '', iconPosition = 'start', ...rest }: ButtonProps) {
  return <GlassButton material="tinted" iconPosition={iconPosition} className={`${LOOK[variant]} ${className}`} {...rest} />
}
