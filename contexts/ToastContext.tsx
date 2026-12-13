'use client'

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { AlertCircle, ArrowRight, Undo2, type LucideIcon } from 'lucide-react'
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

type Toast = ToastInput & { id: number }

const ToastContext = createContext<(toast: ToastInput) => void>(() => {})

/** One toast at a time for the whole app (plan and compare actions), above the tab bar. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const { language } = useLanguage()
  const zh = language === 'zh'
  const pathname = usePathname() || '/'
  const reduced = useReducedMotion()
  const [toast, setToast] = useState<Toast | null>(null)
  const [paused, setPaused] = useState(false)

  const notify = useCallback((input: ToastInput) => {
    setPaused(false)
    setToast({ ...input, id: Date.now() })
  }, [])

  // Actionable toasts stay a little longer, and never time out under the pointer.
  useEffect(() => {
    if (!toast || paused) return
    const timer = window.setTimeout(() => setToast(null), toast.undo ? 4200 : 2600)
    return () => window.clearTimeout(timer)
  }, [toast, paused])

  const target = toast?.href?.split('#')[0].replace(/\/$/, '')
  const showView = !!toast?.href && pathname.replace(/\/$/, '') !== target
  const Icon = toast?.tone === 'full' ? AlertCircle : toast?.icon ?? AlertCircle

  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div className="toast-region" aria-live="polite">
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id}
              role="status"
              className="toast plan-toast"
              data-tone={toast.tone}
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1, zIndex: 1 }}
              exit={reduced ? { opacity: 0, zIndex: 0 } : { opacity: 0, y: 8, scale: 0.98, zIndex: 0, transition: { duration: 0.14 } }}
              transition={{ duration: reduced ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
              onPointerEnter={() => setPaused(true)}
              onPointerLeave={() => setPaused(false)}
              onFocus={() => setPaused(true)}
              onBlur={() => setPaused(false)}
            >
              <span className="plan-toast-icon"><Icon className="h-4 w-4" /></span>
              <span className="plan-toast-copy">
                <b>{toast.title}</b>
                {toast.detail && <span>{toast.detail}</span>}
              </span>
              {(toast.undo || showView) && (
                <span className="plan-toast-actions">
                  {toast.undo && (
                    <button type="button" onClick={() => { toast.undo?.(); setToast(null) }}>
                      <Undo2 className="h-3.5 w-3.5" />{zh ? '撤销' : 'Undo'}
                    </button>
                  )}
                  {showView && (
                    <Link href={toast.href!} onClick={() => setToast(null)}>
                      {zh ? '查看' : 'View'}<ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </span>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  return useContext(ToastContext)
}
