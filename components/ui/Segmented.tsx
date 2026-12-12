'use client'

import { useId, useRef, type ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { motionEase, motionTime } from '../../lib/motion'

export interface SegmentOption<T extends string | number> {
  value: T
  label: ReactNode
  count?: ReactNode
  disabled?: boolean
}

/** Radio-group segmented control with a travelling thumb and arrow-key support. */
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
  const id = useId()
  const reduced = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)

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
      className={`seg ${size === 'lg' ? 'seg-lg' : ''} ${block ? 'seg-block' : ''} ${className}`}
      onKeyDown={(event) => {
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') { event.preventDefault(); move(1) }
        if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') { event.preventDefault(); move(-1) }
      }}
    >
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={String(option.value)}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            disabled={option.disabled}
            className="seg-item"
            onClick={() => onChange(option.value)}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                className="seg-thumb"
                transition={{ duration: reduced ? 0 : motionTime.surface, ease: motionEase.travel }}
              />
            )}
            <span className="seg-text">{option.label}</span>
            {option.count !== undefined && <span className="seg-count">{option.count}</span>}
          </button>
        )
      })}
    </div>
  )
}
