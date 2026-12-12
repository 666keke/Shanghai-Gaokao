'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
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

export function PlanProvider({ children }: { children: ReactNode }) {
  const { language } = useLanguage()
  const [slots, setSlotsState] = useState<PlanSlot[]>([])
  const [hydrated, setHydrated] = useState(false)
  const [notice, setNotice] = useState<{ id: number; text: string } | null>(null)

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

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 2400)
    return () => window.clearTimeout(timer)
  }, [notice])

  const zh = language === 'zh'
  const say = useCallback((zhText: string, enText: string) => setNotice({ id: Date.now(), text: zh ? zhText : enText }), [zh])

  const value = useMemo<PlanState>(() => {
    const has = (group: string) => slots.some((s) => s.group === group)
    const add = (group: string, custom?: CustomGroup): AddResult => {
      if (has(group)) return 'exists'
      if (slots.length >= MAX_SLOTS) {
        say(`志愿表已满 ${MAX_SLOTS} 个，请先移除一个`, `The plan is full (${MAX_SLOTS}). Remove one first.`)
        return 'full'
      }
      setSlotsState((cur) => [...cur, { id: newId(), group, majors: [], adjust: true, code: '', ...(custom ? { custom } : {}) }])
      say(`已加入志愿表 · 第 ${slots.length + 1} 志愿`, `Added to plan as choice ${slots.length + 1}`)
      return 'added'
    }
    return {
      slots,
      hydrated,
      has,
      add,
      toggle: (group) => {
        if (has(group)) {
          setSlotsState((cur) => cur.filter((s) => s.group !== group))
          return 'removed'
        }
        return add(group)
      },
      remove: (id) => setSlotsState((cur) => cur.filter((s) => s.id !== id)),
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
  }, [slots, hydrated, say])

  return (
    <PlanContext.Provider value={value}>
      {children}
      <AnimatePresence>
        {notice && (
          <div className="pointer-events-none fixed inset-x-4 bottom-[calc(var(--tabbar-h)+20px)] z-[120] flex justify-center" aria-live="polite">
            <motion.div key={notice.id} initial={{ opacity: 0, y: 12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.18 }} className="toast" role="status">
              {notice.text}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </PlanContext.Provider>
  )
}

export function usePlan() {
  const ctx = useContext(PlanContext)
  if (!ctx) throw new Error('usePlan must be used within PlanProvider')
  return ctx
}
