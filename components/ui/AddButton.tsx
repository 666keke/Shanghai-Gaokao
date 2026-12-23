'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Plus } from 'lucide-react'
import Button from './Button'

/**
 * The page's "add", in the same corner on every page that has one: a round + above the tab bar on
 * phones, with its label on wider screens. Leave it out while the page is empty, when the empty
 * state's own button does the job.
 */
export default function AddButton({ label, disabled, onClick }: { label: string; disabled?: boolean; onClick: () => void }) {
  // In the body: the page's entrance animates a transform, which would anchor `fixed` to the page.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  if (!mounted) return null
  return createPortal(
    <div className="add-button no-print">
      <Button variant="primary" size="lg" icon={<Plus />} aria-label={label} title={label} disabled={disabled} onClick={onClick} className="h-14! max-lg:w-14 max-lg:gap-0! max-lg:px-0! lg:px-6! [&_svg]:size-6!">
        <span className="max-lg:hidden">{label}</span>
      </Button>
    </div>,
    document.body,
  )
}
