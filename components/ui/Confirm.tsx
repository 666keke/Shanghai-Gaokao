'use client'

import { useState, type ReactNode } from 'react'
import { createConfirm, GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogDescription, GlassDialogFooter, GlassDialogTitle } from '@/components/liquid-glass/glass-dialog'
import { PANE_MOTION } from './Sheet'
import { useCopy } from '../../contexts/LanguageContext'

/** A question asked from code: `if (await ask()) …`, with `dialog` rendered somewhere on the page. */
export function useConfirm({ title, description, action }: { title: ReactNode; description?: ReactNode; action: ReactNode }) {
  const { c } = useCopy()
  const [ask] = useState(() => createConfirm())
  const dialog = (
    <GlassDialog alert controller={ask.controller}>
      <GlassDialogContent className={PANE_MOTION}>
        <GlassDialogTitle>{title}</GlassDialogTitle>
        {description && <GlassDialogDescription>{description}</GlassDialogDescription>}
        <GlassDialogFooter>
          <GlassDialogClose>{c('取消', 'Cancel')}</GlassDialogClose>
          <GlassDialogClose variant="solid" value="confirm" className="bg-ink! hover:bg-ink/85!">{action}</GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
  return { ask, dialog }
}
