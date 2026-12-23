'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Plus } from 'lucide-react'
import Button from './Button'

/** How far a scroll goes one way before the button follows it, so a wavering finger changes nothing. */
const TURN = 24

/**
 * The page's "add", in the same corner on every page that has one. It says what it adds at the top
 * of the page, folds to a round + while the page is read downwards, and unfolds on the way back up
 * (Material's extended floating button). Hover and keyboard focus unfold it too. Leave it out while
 * the page is empty, when the empty state's own button does the job.
 */
export default function AddButton({ label, disabled, onClick }: { label: string; disabled?: boolean; onClick: () => void }) {
  // In the body: the page's entrance animates a transform, which would anchor `fixed` to the page.
  const [mounted, setMounted] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => setMounted(true), [])

  useEffect(() => {
    if (!mounted) return
    // (Clamped: iOS lets a page overshoot both ends, which is not a change of direction.)
    const at = () => Math.min(Math.max(0, window.scrollY), Math.max(0, document.documentElement.scrollHeight - window.innerHeight))
    const fold = (on: boolean) => root.current?.toggleAttribute('data-folded', on)
    let turn = at()
    let down = turn > TURN
    let frame = 0
    // An attribute, not state: a scroll renders nothing.
    fold(down)
    const update = () => {
      frame = 0
      const y = at()
      if (y <= TURN) { down = false; turn = y; fold(false); return }
      // `turn` is the furthest point reached in the current direction.
      if (down ? y > turn : y < turn) turn = y
      else if (Math.abs(y - turn) > TURN) { down = !down; turn = y; fold(down) }
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update) }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [mounted])

  if (!mounted) return null
  return createPortal(
    <div ref={root} className="add-button no-print">
      <Button variant="primary" size="lg" icon={<Plus />} aria-label={label} disabled={disabled} onClick={onClick} className="h-14! gap-0! px-4! [&_svg]:size-6!">
        <span className="add-label"><span>{label}</span></span>
      </Button>
    </div>,
    document.body,
  )
}
