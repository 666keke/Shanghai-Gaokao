'use client'

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import dynamic from 'next/dynamic'
import * as Dialog from '@radix-ui/react-dialog'
import { keepToasts } from '../lib/utils'
import { whenDataSettled } from '../lib/data'
import type { ProfileTarget } from './ProfileBody'

// The sheet body carries the chart library; load it on demand (and warm it up when the
// browser is idle) so it never weighs on a page's first load.
const loadBody = () => import('./ProfileBody')
const ProfileBody = dynamic(loadBody, {
  ssr: false,
  loading: () => (
    <div className="grid gap-3 p-5" aria-busy="true">
      <div className="skeleton h-12 w-2/3" />
      <div className="skeleton h-44" />
      <div className="skeleton h-28" />
    </div>
  ),
})

const ProfileContext = createContext<(university: string, group?: string) => void>(() => {})

export function useOpenProfile() {
  return useContext(ProfileContext)
}

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<ProfileTarget | null>(null)
  const [open, setOpen] = useState(false)
  const openProfile = useCallback((university: string, group?: string) => {
    setTarget({ university, group })
    setOpen(true)
  }, [])

  // Warm the sheet up once the page's data is in, so it never competes with it. Pages that load
  // no data (the rules guide) skip this; the sheet then loads when first opened.
  useEffect(() => {
    const settled = whenDataSettled()
    if (!settled) return
    let cancelled = false
    let idle = 0
    let timer = 0
    settled.then(() => {
      if (cancelled) return
      if (typeof window.requestIdleCallback === 'function') idle = window.requestIdleCallback(() => void loadBody(), { timeout: 5000 })
      else timer = window.setTimeout(() => void loadBody(), 1500)
    })
    return () => {
      cancelled = true
      if (idle) window.cancelIdleCallback(idle)
      if (timer) window.clearTimeout(timer)
    }
  }, [])

  return (
    <ProfileContext.Provider value={openProfile}>
      {children}
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="overlay" />
          <Dialog.Content onInteractOutside={keepToasts} className="sheet sheet-wide" aria-describedby={undefined}>
            {target && <ProfileBody key={`${target.university}|${target.group ?? ''}`} target={target} />}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </ProfileContext.Provider>
  )
}
