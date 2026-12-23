'use client'

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { AlertCircle, type LucideIcon } from 'lucide-react'
import { GlassToast, GlassToastAction, GlassToastDescription, GlassToastTitle, GlassToaster, toast } from '@/components/liquid-glass/glass-toast'
import { useLanguage } from './LanguageContext'

export interface ToastInput {
  /** added: accent icon · removed: neutral · full: amber warning. */
  tone: 'added' | 'removed' | 'full'
  title: string
  detail?: string
  icon?: LucideIcon
  undo?: () => void
  /** Where "View" goes; hidden when already on that page. */
  href?: string
}

const ToastContext = createContext<(toast: ToastInput) => void>(() => {})

// One id for the whole app: a new message takes the place of the one showing, so Undo always
// belongs to the last thing that happened.
const TOAST_ID = 'app'
const ICON_TONE = { added: 'bg-accent text-white', removed: 'bg-ink/8 text-ink', full: 'bg-[var(--steady)] text-white' }

/** The toaster measures its offset in px, so it has to know whether the bottom tab bar is there. */
function useToastOffset() {
  const [offset, setOffset] = useState(20)
  useEffect(() => {
    const phone = window.matchMedia('(max-width: 1023px)')
    const sync = () => setOffset(phone.matches ? 84 : 20)
    sync()
    phone.addEventListener('change', sync)
    return () => phone.removeEventListener('change', sync)
  }, [])
  return offset
}

/** Plan and compare confirmations, as one glass toast above the tab bar. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const { language } = useLanguage()
  const zh = language === 'zh'
  const pathname = (usePathname() || '/').replace(/\/$/, '')
  const offset = useToastOffset()

  const notify = useCallback((input: ToastInput) => {
    toast({
      id: TOAST_ID,
      title: input.title,
      description: input.detail,
      duration: input.undo ? 4200 : 2600,
      action: input.undo ? { label: zh ? '撤销' : 'Undo', onAction: () => input.undo?.() } : undefined,
      data: input,
    })
  }, [zh])

  return (
    <ToastContext.Provider value={notify}>
      {children}
      {/* These confirm frequent one-tap actions, so the page itself stays still (gather). */}
      <GlassToaster side="bottom" align="center" offset={offset} gather={false} tint={0.62} aria-label={zh ? '通知' : 'Notifications'}>
        {(item) => {
          const input = item.data as ToastInput
          const Icon = input.tone === 'full' ? AlertCircle : input.icon ?? AlertCircle
          const showView = !!input.href && pathname !== input.href.split('#')[0]
          return (
            <GlassToast icon={<span className={`grid size-8 shrink-0 place-items-center rounded-full ${ICON_TONE[input.tone]}`}><Icon className="size-4" /></span>}>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5 py-0.5">
                <GlassToastTitle className="truncate" />
                {input.detail && <GlassToastDescription className="truncate text-[13px]" />}
              </div>
              {showView && (
                <Link href={input.href!} onClick={() => toast.dismiss(TOAST_ID)} className="inline-flex h-8 shrink-0 items-center rounded-full px-2 text-[13px] font-semibold text-[color:var(--accent-ink)]">
                  {zh ? '查看' : 'View'}
                </Link>
              )}
              {input.undo && <GlassToastAction />}
            </GlassToast>
          )
        }}
      </GlassToaster>
    </ToastContext.Provider>
  )
}

export function useToast() {
  return useContext(ToastContext)
}
