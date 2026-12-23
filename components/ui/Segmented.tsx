'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useReducedMotion } from 'framer-motion'
import { GlassLens } from '@/components/liquid-glass'

export interface SegmentOption<T extends string | number> {
  value: T
  label: ReactNode
  count?: ReactNode
  disabled?: boolean
  /** Tier key: tints the selected pill with that tier's colour. */
  tone?: string
}

/**
 * Segmented control whose selection travels as the kit's glass lens. It is GlassLens on our own
 * markup rather than GlassTabs because it needs counts, tier colours and a row that scrolls on
 * phones. A radio group by default; pass `panelId` to make it the tabs of that panel.
 */
export default function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
  block,
  panelId,
  className = '',
}: {
  value: T
  options: SegmentOption<T>[]
  onChange: (value: T) => void
  label: string
  block?: boolean
  panelId?: string
  className?: string
}) {
  const reduced = useReducedMotion()
  const scroller = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ start: false, end: false })
  const settled = useRef(false)
  const selected = () => scroller.current?.querySelector<HTMLElement>('[data-on]')

  // Fade whichever edge has more to scroll.
  useEffect(() => {
    const root = scroller.current
    if (!root) return
    const measure = () => {
      const start = root.scrollLeft > 1
      const end = root.scrollLeft + root.clientWidth < root.scrollWidth - 1
      setEdges((cur) => (cur.start === start && cur.end === end ? cur : { start, end }))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(root)
    if (root.firstElementChild) observer.observe(root.firstElementChild)
    root.addEventListener('scroll', measure, { passive: true })
    return () => {
      observer.disconnect()
      root.removeEventListener('scroll', measure)
    }
  }, [])

  // Keep the selection visible inside a scrolling row (horizontal only; never moves the page).
  useEffect(() => {
    const root = scroller.current
    const el = selected()
    if (root && el && root.scrollWidth > root.clientWidth) {
      const box = el.getBoundingClientRect()
      const view = root.getBoundingClientRect()
      const pad = 44
      const delta = box.left < view.left + pad ? box.left - view.left - pad : box.right > view.right - pad ? box.right - view.right + pad : 0
      if (delta) root.scrollBy({ left: delta, behavior: settled.current && !reduced ? 'smooth' : 'auto' })
    }
    settled.current = true
  }, [value, reduced])

  const move = (delta: number) => {
    const enabled = options.filter((o) => !o.disabled)
    const index = enabled.findIndex((o) => o.value === value)
    const next = enabled[(index + delta + enabled.length) % enabled.length]
    if (!next) return
    onChange(next.value)
    requestAnimationFrame(() => selected()?.focus())
  }

  return (
    <div ref={scroller} className={`seg-scroll ${className}`} data-fade-start={edges.start || undefined} data-fade-end={edges.end || undefined}>
      <div
        role={panelId ? 'tablist' : 'radiogroup'}
        aria-label={label}
        data-glass-host=""
        className={`seg ${block ? 'seg-block' : ''}`}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight' || event.key === 'ArrowDown') { event.preventDefault(); move(1) }
          if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') { event.preventDefault(); move(-1) }
        }}
      >
        <GlassLens value={value} orientation="horizontal" />
        {options.map((option) => {
          const on = option.value === value
          const state = panelId
            ? { role: 'tab', 'aria-selected': on, 'aria-controls': panelId, id: `tab-${option.value}` }
            : { role: 'radio', 'aria-checked': on }
          return (
            <button key={String(option.value)} type="button" {...state} data-on={on || undefined} tabIndex={on ? 0 : -1} disabled={option.disabled} className="seg-item" onClick={() => onChange(option.value)}>
              {on && <span aria-hidden="true" data-glass-highlight="" data-tier={option.tone} className="seg-thumb" />}
              <span className="seg-text">{option.label}</span>
              {option.count !== undefined && <span className="seg-count">{option.count}</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}
