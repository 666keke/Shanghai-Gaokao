'use client'

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { motionEase, motionTime } from '../../lib/motion'

export interface SegmentOption<T extends string | number> {
  value: T
  label: ReactNode
  count?: ReactNode
  disabled?: boolean
  /** Tier key: tints the selected pill and its count with that tier's colour. */
  tone?: string
}

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

/**
 * Radio-group segmented control. One pill travels to the selected option (and takes its
 * tone); when the row overflows, it scrolls to keep the selection in view and fades its edges.
 */
export default function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
  size,
  block,
  className = '',
}: {
  value: T
  options: SegmentOption<T>[]
  onChange: (value: T) => void
  label: string
  size?: 'lg'
  block?: boolean
  className?: string
}) {
  const reduced = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)
  const [thumb, setThumb] = useState<{ x: number; w: number } | null>(null)
  const [edges, setEdges] = useState({ start: false, end: false })
  const settled = useRef(false)
  const active = options.find((o) => o.value === value)

  // Measure the selected option; re-measure when any option or the row changes size.
  useIsoLayoutEffect(() => {
    const root = ref.current
    if (!root) return
    const measure = () => {
      const el = root.querySelector<HTMLElement>('[aria-checked="true"]')
      setThumb((cur) => {
        if (!el) return null
        // Sub-pixel layout position; divide out any ancestor scale (e.g. a sheet mid-open).
        const box = el.getBoundingClientRect()
        const rootBox = root.getBoundingClientRect()
        const scale = root.offsetWidth ? rootBox.width / root.offsetWidth : 1
        const next = { x: (box.left - rootBox.left) / scale + root.scrollLeft, w: box.width / scale }
        return cur && cur.x === next.x && cur.w === next.w ? cur : next
      })
      setEdges((cur) => {
        const start = root.scrollLeft > 1
        const end = root.scrollLeft + root.clientWidth < root.scrollWidth - 1
        return cur.start === start && cur.end === end ? cur : { start, end }
      })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(root)
    Array.from(root.children).forEach((child) => observer.observe(child))
    root.addEventListener('scroll', measure, { passive: true })
    return () => {
      observer.disconnect()
      root.removeEventListener('scroll', measure)
    }
  }, [value, options.length])

  // Keep the selection visible inside a scrolling row (horizontal only; never moves the page).
  useEffect(() => {
    const root = ref.current
    const el = root?.querySelector<HTMLElement>('[aria-checked="true"]')
    if (!root || !el || root.scrollWidth <= root.clientWidth) { settled.current = true; return }
    const pad = 24
    const left = el.offsetLeft - pad
    const right = el.offsetLeft + el.offsetWidth + pad - root.clientWidth
    const target = root.scrollLeft > left ? left : root.scrollLeft < right ? right : null
    if (target !== null) root.scrollTo({ left: Math.max(0, target), behavior: settled.current && !reduced ? 'smooth' : 'auto' })
    settled.current = true
  }, [value, reduced])

  const move = (delta: number) => {
    const enabled = options.filter((o) => !o.disabled)
    const index = enabled.findIndex((o) => o.value === value)
    const next = enabled[(index + delta + enabled.length) % enabled.length]
    if (!next) return
    onChange(next.value)
    requestAnimationFrame(() => ref.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus())
  }

  return (
    <div
      ref={ref}
      role="radiogroup"
      aria-label={label}
      data-fade-start={edges.start || undefined}
      data-fade-end={edges.end || undefined}
      className={`seg ${size === 'lg' ? 'seg-lg' : ''} ${block ? 'seg-block' : ''} ${className}`}
      onKeyDown={(event) => {
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') { event.preventDefault(); move(1) }
        if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') { event.preventDefault(); move(-1) }
      }}
    >
      {thumb && (
        <motion.span
          aria-hidden="true"
          className="seg-thumb"
          data-tier={active?.tone}
          initial={false}
          animate={{ x: thumb.x, width: thumb.w }}
          transition={{ duration: reduced ? 0 : motionTime.surface, ease: motionEase.travel }}
        />
      )}
      {options.map((option) => {
        const on = option.value === value
        return (
          <button
            key={String(option.value)}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            disabled={option.disabled}
            data-tier={option.tone}
            className="seg-item"
            onClick={() => onChange(option.value)}
          >
            {/* Before the first measurement (server render) the pill sits in the item itself. */}
            {on && !thumb && <span className="seg-thumb is-static" data-tier={option.tone} aria-hidden="true" />}
            <span className="seg-text">{option.label}</span>
            {option.count !== undefined && <span className="seg-count">{option.count}</span>}
          </button>
        )
      })}
    </div>
  )
}
