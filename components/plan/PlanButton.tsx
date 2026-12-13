'use client'

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Check, ClipboardList, Plus } from 'lucide-react'
import { useCopy } from '../../contexts/LanguageContext'
import { MAX_SLOTS, groupLabel, usePlan } from '../../contexts/PlanContext'

/**
 * One-tap 志愿表 toggle. Once added it shows the group's 志愿 number, so the list doubles as a
 * picture of the plan. `icon` is the compact row control; `button` is the labelled version.
 */
export default function PlanButton({ group, variant = 'icon' }: { group: string; variant?: 'icon' | 'button' }) {
  const { zh, c } = useCopy()
  const plan = usePlan()
  const reduced = useReducedMotion()
  const index = plan.slots.findIndex((s) => s.group === group)
  const added = index >= 0
  const full = !added && plan.slots.length >= MAX_SLOTS
  const name = groupLabel(group, zh)
  const label = added
    ? c(`第 ${index + 1} 志愿：${name}，点击移出志愿表`, `Choice ${index + 1}: ${name}. Remove from plan`)
    : full
      ? c(`志愿表已满 ${MAX_SLOTS} 个`, `Plan is full (${MAX_SLOTS})`)
      : c(`把 ${name} 加入志愿表`, `Add ${name} to plan`)
  const pop = reduced ? { initial: false as const } : { initial: { scale: 0.4, opacity: 0 }, animate: { scale: 1, opacity: 1 }, exit: { scale: 0.4, opacity: 0 }, transition: { type: 'spring' as const, stiffness: 520, damping: 26 } }

  if (variant === 'button') {
    return (
      <button type="button" className="plan-btn-lg" aria-pressed={added} aria-disabled={full || undefined} aria-label={label} title={label} onClick={() => plan.toggle(group)}>
        <AnimatePresence initial={false} mode="popLayout">
          {added
            ? <motion.span key="on" className="plan-btn-num" {...pop}>{index + 1}</motion.span>
            : <motion.span key="off" className="flex" {...pop}><ClipboardList className="h-3.5 w-3.5" /></motion.span>}
        </AnimatePresence>
        {added ? c(`第 ${index + 1} 志愿`, `Choice ${index + 1}`) : c('加入志愿表', 'Add to plan')}
        {added && <Check className="h-3.5 w-3.5 opacity-60" />}
      </button>
    )
  }

  return (
    <button
      type="button"
      className="plan-btn"
      aria-pressed={added}
      aria-disabled={full || undefined}
      aria-label={label}
      title={label}
      onClick={(event) => { event.stopPropagation(); plan.toggle(group) }}
    >
      <AnimatePresence initial={false} mode="popLayout">
        {added
          ? <motion.span key={`n${index}`} className="plan-btn-num" {...pop}>{index + 1}</motion.span>
          : <motion.span key="plus" className="flex" {...pop}><Plus className="h-4 w-4" /></motion.span>}
      </AnimatePresence>
    </button>
  )
}
