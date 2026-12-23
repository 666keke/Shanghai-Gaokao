'use client'

import type { ReactNode } from 'react'
import { GlassButton, type GlassButtonProps } from '@/components/liquid-glass'
import { FIELD_TINT } from './GlassSetup'

type Variant = 'primary' | 'outline'

// The main action is tinted in ink. The rest is clear glass, the same as the fields and the year
// picker it stands beside (GlassSetup.tsx gives it their edge, frost and shadow).
const LOOK = {
  primary: { material: 'tinted', className: 'bg-ink text-white' },
  outline: { material: 'clear', className: 'text-ink' },
} as const

// The site's type sizes in place of the kit's 13 and 15px, and a finger-sized height on phones.
const SIZE = { sm: 'text-sm! max-sm:h-10!', md: 'max-sm:h-11!', lg: 'text-base!' } as const

export type ButtonProps = Omit<GlassButtonProps, 'material' | 'tint'> & { variant?: Variant; children?: ReactNode }

/** The site's glass button. `selected` states pass `variant="primary"` with `aria-pressed`. */
export default function Button({ variant = 'outline', className = '', iconPosition = 'start', size = 'md', ...rest }: ButtonProps) {
  const look = LOOK[variant]
  return <GlassButton material={look.material} tint={FIELD_TINT} size={size} iconPosition={iconPosition} className={`${look.className} ${SIZE[size as keyof typeof SIZE] ?? ''} ${className}`} {...rest} />
}
