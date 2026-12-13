'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { AlertCircle, ArrowRight, ClipboardCheck, ClipboardX, Undo2 } from 'lucide-react'
import { useLanguage } from './LanguageContext'

/** One 院校专业组志愿 row, as on the official 本科普通批次 form. */
export interface PlanSlot {
  id: string
  group: string
  /** Up to four 专业志愿, in order. */
  majors: string[]
  /** 愿否专业调剂 (within the group). */
  adjust: boolean
  /** 院校专业组代码, typed by the user from the current-year catalogue. */
  code: string
  /** Present for groups the user entered by hand (not in the dataset). */
  custom?: CustomGroup
}

export interface CustomGroup {
  university: string
  groupNo: string
  /** Reference cutoff rank the user expects, used to place it on the 冲稳保 ladder. */
  rank: number | null
  /** Subject requirement in dataset form, e.g. "物理和化学", "物理或化学"; empty = none. */
  req: string
}

/** Key a custom group the same way the dataset names groups: 院校名(组号). */
export function customGroupKey(university: string, groupNo: string) {
  return `${university.trim()}(${groupNo.trim() || '自定义'})`
}

export const MAX_SLOTS = 24
export const MAX_MAJORS = 4
const STORAGE_KEY = 'gaokao_plan_v1'

type AddResult = 'added' | 'exists' | 'full'

interface PlanState {
  slots: PlanSlot[]
  hydrated: boolean
  has: (group: string) => boolean
  add: (group: string, custom?: CustomGroup) => AddResult
  toggle: (group: string) => AddResult | 'removed'
  remove: (id: string) => void
  move: (id: string, delta: number) => void
  setSlots: (slots: PlanSlot[]) => void
  update: (id: string, patch: Partial<Omit<PlanSlot, 'id' | 'group'>>) => void
  clear: () => void
}

const PlanContext = createContext<PlanState | undefined>(undefined)

export const newId = () => Math.random().toString(36).slice(2, 10)

/** Validate untrusted slot data (storage or a shared link): unique groups, capped sizes. */
export function sanitizeSlots(raw: unknown): PlanSlot[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const slots: PlanSlot[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const s = item as Partial<PlanSlot>
    if (typeof s.group !== 'string' || !s.group || seen.has(s.group)) continue
    seen.add(s.group)
    slots.push({
      id: typeof s.id === 'string' && s.id ? s.id : newId(),
      group: s.group,
      majors: Array.isArray(s.majors) ? s.majors.filter((m): m is string => typeof m === 'string' && !!m).slice(0, MAX_MAJORS) : [],
      adjust: s.adjust !== false,
      code: typeof s.code === 'string' ? s.code.slice(0, 16) : '',
      custom: sanitizeCustom(s.custom),
    })
    if (slots.length >= MAX_SLOTS) break
  }
  return slots
}

function sanitizeCustom(raw: unknown): CustomGroup | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const c = raw as Partial<CustomGroup>
  if (typeof c.university !== 'string' || !c.university.trim()) return undefined
  return {
    university: c.university.trim().slice(0, 40),
    groupNo: typeof c.groupNo === 'string' ? c.groupNo.trim().slice(0, 10) : '',
    rank: typeof c.rank === 'number' && Number.isFinite(c.rank) && c.rank > 0 ? Math.round(c.rank) : null,
    req: typeof c.req === 'string' ? c.req.slice(0, 40) : '',
  }
}

/** "复旦大学(03)" → "复旦大学 03组" (zh) / "复旦大学 · 03" (en). */
export function groupLabel(group: string, zh: boolean) {
  const m = group.match(/^(.*)\(([^()]*)\)$/)
  if (!m) return group
  return zh ? `${m[1]} ${m[2]}${/^\d+$/.test(m[2]) ? '组' : ''}` : `${m[1]} · ${m[2]}`
}

interface Notice {
  id: number
  tone: 'added' | 'removed' | 'full'
  title: string
  detail?: string
  undo?: () => void
}

export function PlanProvider({ children }: { children: ReactNode }) {
  const { language } = useLanguage()
  const pathname = usePathname()
  const reduced = useReducedMotion()
  const [slots, setSlotsState] = useState<PlanSlot[]>([])
  const [hydrated, setHydrated] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    try {
      setSlotsState(sanitizeSlots(JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')))
    } catch {
      /* unavailable or corrupt: start empty */
    }
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (!hydrated) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(slots))
    } catch {
      /* ignore */
    }
  }, [slots, hydrated])

  // Actionable notices stay a little longer, and never time out under the pointer.
  useEffect(() => {
    if (!notice || paused) return
    const timer = window.setTimeout(() => setNotice(null), notice.undo ? 4200 : 2600)
    return () => window.clearTimeout(timer)
  }, [notice, paused])

  const zh = language === 'zh'
  const notify = useCallback((n: Omit<Notice, 'id'>) => { setPaused(false); setNotice({ ...n, id: Date.now() }) }, [])

  const value = useMemo<PlanState>(() => {
    const has = (group: string) => slots.some((s) => s.group === group)
    /** Put a removed slot back where it was. */
    const restore = (slot: PlanSlot, index: number) => () =>
      setSlotsState((cur) => {
        if (cur.some((s) => s.group === slot.group) || cur.length >= MAX_SLOTS) return cur
        const next = [...cur]
        next.splice(Math.min(index, next.length), 0, slot)
        return next
      })
    const removeAt = (index: number) => {
      const slot = slots[index]
      if (!slot) return
      setSlotsState((cur) => cur.filter((s) => s.id !== slot.id))
      notify({ tone: 'removed', title: zh ? '已移出志愿表' : 'Removed from plan', detail: groupLabel(slot.group, zh), undo: restore(slot, index) })
    }
    const add = (group: string, custom?: CustomGroup): AddResult => {
      if (has(group)) return 'exists'
      if (slots.length >= MAX_SLOTS) {
        notify({ tone: 'full', title: zh ? `志愿表已满 ${MAX_SLOTS} 个` : `Plan is full (${MAX_SLOTS})`, detail: zh ? '先移除一个，再加入新的专业组' : 'Remove one before adding another' })
        return 'full'
      }
      const slot: PlanSlot = { id: newId(), group, majors: [], adjust: true, code: '', ...(custom ? { custom } : {}) }
      setSlotsState((cur) => [...cur, slot])
      notify({
        tone: 'added',
        title: zh ? `已加入第 ${slots.length + 1} 志愿` : `Added as choice ${slots.length + 1}`,
        detail: groupLabel(group, zh),
        undo: () => setSlotsState((cur) => cur.filter((s) => s.id !== slot.id)),
      })
      return 'added'
    }
    return {
      slots,
      hydrated,
      has,
      add,
      toggle: (group) => {
        const index = slots.findIndex((s) => s.group === group)
        if (index >= 0) {
          removeAt(index)
          return 'removed'
        }
        return add(group)
      },
      remove: (id) => removeAt(slots.findIndex((s) => s.id === id)),
      move: (id, delta) =>
        setSlotsState((cur) => {
          const i = cur.findIndex((s) => s.id === id)
          const j = i + delta
          if (i < 0 || j < 0 || j >= cur.length) return cur
          const next = [...cur]
          ;[next[i], next[j]] = [next[j], next[i]]
          return next
        }),
      setSlots: (next) => setSlotsState(next.slice(0, MAX_SLOTS)),
      update: (id, patch) => setSlotsState((cur) => cur.map((s) => (s.id === id ? { ...s, ...patch, majors: (patch.majors ?? s.majors).slice(0, MAX_MAJORS), custom: patch.custom ? sanitizeCustom(patch.custom) : s.custom } : s))),
      clear: () => setSlotsState([]),
    }
  }, [slots, hydrated, notify, zh])

  const onPlanPage = /\/plan\/?$/.test(pathname || '')
  const Icon = notice?.tone === 'added' ? ClipboardCheck : notice?.tone === 'full' ? AlertCircle : ClipboardX

  return (
    <PlanContext.Provider value={value}>
      {children}
      <div className="toast-region" aria-live="polite">
        <AnimatePresence>
          {notice && (
            <motion.div
              key={notice.id}
              role="status"
              className="toast plan-toast"
              data-tone={notice.tone}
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
                <b>{notice.title}</b>
                {notice.detail && <span>{notice.detail}</span>}
              </span>
              {(notice.undo || (notice.tone !== 'removed' && !onPlanPage)) && (
                <span className="plan-toast-actions">
                  {notice.undo && (
                    <button type="button" onClick={() => { notice.undo?.(); setNotice(null) }}>
                      <Undo2 className="h-3.5 w-3.5" />{zh ? '撤销' : 'Undo'}
                    </button>
                  )}
                  {notice.tone !== 'removed' && !onPlanPage && (
                    <Link href="/plan" onClick={() => setNotice(null)}>
                      {zh ? '查看' : 'View'}<ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </span>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </PlanContext.Provider>
  )
}

export function usePlan() {
  const ctx = useContext(PlanContext)
  if (!ctx) throw new Error('usePlan must be used within PlanProvider')
  return ctx
}
