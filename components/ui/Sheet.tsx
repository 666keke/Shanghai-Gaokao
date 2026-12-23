'use client'

import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogDescription, GlassDialogTitle } from '@/components/liquid-glass/glass-dialog'
import { useCopy } from '../../contexts/LanguageContext'

/** The pane arrives in half the kit's time, on a small overshoot; it already leaves quickly. */
export const PANE_MOTION = 'not-data-[ending-style]:[transition:opacity_.12s_ease-out,scale_.28s_cubic-bezier(.3,1.35,.5,1)]!'

/**
 * Task dialog: a pane of glass with a head, a body that scrolls and a foot. Denser than the kit's
 * own alerts, so the pane carries more tint to keep long lists readable.
 */
export default function Sheet({ open, onOpenChange, wide = false, initialFocus, children }: { open: boolean; onOpenChange: (open: boolean) => void; wide?: boolean; /** CSS selector of what to focus on opening; the close button otherwise. */ initialFocus?: string; children: ReactNode }) {
  return (
    <GlassDialog open={open} onOpenChange={(next: boolean) => onOpenChange(next)}>
      <GlassDialogContent initialFocus={initialFocus} tint={0.74} className={`${PANE_MOTION} ${wide ? 'w-[min(47.5rem,calc(100%-1.5rem))]!' : 'w-[min(35rem,calc(100%-1.5rem))]!'}`}>
        {children}
      </GlassDialogContent>
    </GlassDialog>
  )
}

export function SheetHead({ children }: { children: ReactNode }) {
  const { c } = useCopy()
  return (
    <div className="sheet-head">
      <div className="min-w-0 flex-1">{children}</div>
      <GlassDialogClose aria-label={c('关闭', 'Close')} className="-mt-1.5 -mr-2 size-9! max-sm:size-11! shrink-0 px-0!"><X /></GlassDialogClose>
    </div>
  )
}

/** The way out at the foot of the pane; `solid` is the site's ink, not the kit's blue. */
export function SheetDone({ solid = false, children, className = '', ...rest }: { solid?: boolean } & Parameters<typeof GlassDialogClose>[0]) {
  return <GlassDialogClose variant={solid ? 'solid' : 'quiet'} className={`h-11! min-w-28 text-base! ${solid ? 'bg-ink! hover:bg-ink/85!' : ''} ${className}`} {...rest}>{children}</GlassDialogClose>
}

export { GlassDialogTitle as SheetTitle, GlassDialogDescription as SheetDescription }
