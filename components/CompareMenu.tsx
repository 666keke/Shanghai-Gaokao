'use client'

import { useEffect, useRef, useState } from 'react'
import { Building2, Layers, LineChart } from 'lucide-react'
import { GlassMenu, GlassMenuCheckboxItem, GlassMenuContent, GlassMenuGroup, GlassMenuLabel, GlassMenuTrigger } from '@/components/liquid-glass/glass-menu'
import { useCompareBasket } from '../contexts/CompareBasketContext'
import { useCopy } from '../contexts/LanguageContext'
import { groupLabel } from '../contexts/PlanContext'
import { useToast } from '../contexts/ToastContext'

/** Row action on lookup results: add the group or its whole university to 院校对比. */
export default function CompareMenu({ universityName, groupName }: { universityName: string; groupName: string }) {
  const { zh, c } = useCopy()
  const basket = useCompareBasket()
  const notify = useToast()
  // A result list has hundreds of rows, so a row's button is plain except while its menu is out:
  // a press gives it its glass, the menu opens on the next frame, and once the menu has folded
  // back into the button the plain one returns.
  const [glass, setGlass] = useState(false)
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLSpanElement>(null)
  const opened = useRef(false)
  const refocus = useRef(false)
  useEffect(() => {
    if (!glass) {
      if (refocus.current) root.current?.querySelector('button')?.focus({ preventScroll: true })
      refocus.current = false
      return
    }
    opened.current = false
    const frame = requestAnimationFrame(() => { opened.current = true; setOpen(true) })
    return () => cancelAnimationFrame(frame)
  }, [glass])
  useEffect(() => {
    if (!glass || open || !opened.current) return
    const timer = setTimeout(() => {
      refocus.current = !!root.current?.contains(document.activeElement)
      setGlass(false)
    }, 700)
    return () => clearTimeout(timer)
  }, [glass, open])

  const groupAdded = basket.hasMajorGroup(groupName)
  const universityAdded = basket.hasUniversity(universityName)
  const selectedCount = Number(groupAdded) + Number(universityAdded)

  // Each change confirms itself with an undoable toast whose "View" opens the compare page in
  // the matching mode, so the selection never has to be managed anywhere but there.
  const toggleGroup = () => {
    const detail = groupLabel(groupName, zh)
    if (groupAdded) {
      basket.removeMajorGroup(groupName)
      notify({ tone: 'removed', icon: LineChart, title: c('已移出专业组对比', 'Removed from group comparison'), detail, undo: () => basket.addMajorGroup(groupName) })
    } else if (basket.addMajorGroup(groupName)) {
      const n = basket.majorGroups.length + 1
      notify({ tone: 'added', icon: LineChart, title: c(`已加入专业组对比 · ${n}/6`, `Added to group comparison · ${n}/6`), detail, undo: () => basket.removeMajorGroup(groupName), href: '/trends#major-groups' })
    }
  }
  const toggleUniversity = () => {
    if (universityAdded) {
      basket.removeUniversity(universityName)
      notify({ tone: 'removed', icon: LineChart, title: c('已移出院校对比', 'Removed from comparison'), detail: universityName, undo: () => basket.addUniversity(universityName) })
    } else if (basket.addUniversity(universityName)) {
      const n = basket.universities.length + 1
      notify({ tone: 'added', icon: LineChart, title: c(`已加入院校对比 · ${n}/6`, `Added to comparison · ${n}/6`), detail: universityName, undo: () => basket.removeUniversity(universityName), href: '/trends' })
    }
  }

  const label = `${groupName} ${selectedCount ? c(`已加入对比 ${selectedCount} 项`, `in comparison (${selectedCount})`) : c('加入院校对比', 'compare options')}`

  return (
    <span ref={root} className="relative inline-flex">
      {glass ? (
        <GlassMenu open={open} onOpenChange={(next: boolean) => setOpen(next)}>
          <GlassMenuTrigger aria-label={label} className="size-[34px]! px-0!"><LineChart /></GlassMenuTrigger>
          <GlassMenuContent align="end" className="min-w-56">
            <GlassMenuGroup>
              <GlassMenuLabel className="max-w-56 truncate">{universityName}</GlassMenuLabel>
              <GlassMenuCheckboxItem value="group" checked={groupAdded} onCheckedChange={toggleGroup} closeOnSelect><Layers />{c('对比专业组', 'Compare group')}</GlassMenuCheckboxItem>
              <GlassMenuCheckboxItem value="university" checked={universityAdded} onCheckedChange={toggleUniversity} closeOnSelect><Building2 />{c('对比整所院校', 'Compare university')}</GlassMenuCheckboxItem>
            </GlassMenuGroup>
          </GlassMenuContent>
        </GlassMenu>
      ) : (
        <button type="button" className="compare-trigger" aria-haspopup="menu" aria-expanded={false} aria-label={label} title={c('加入院校对比', 'Compare')} onClick={() => setGlass(true)}>
          <LineChart className="h-4 w-4" />
        </button>
      )}
      {selectedCount > 0 && !open && <span className="compare-trigger-dot" aria-hidden="true" />}
    </span>
  )
}
