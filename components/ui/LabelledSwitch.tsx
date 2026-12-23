'use client'

import { Switch } from '@/components/liquid-glass/controls/Switch'

/** The kit's switch for rows that set their own text: the name is kept for screen readers only. */
export default function LabelledSwitch({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean }) {
  return (
    <span className="relative inline-flex shrink-0 [&_label]:sr-only">
      <Switch label={label} checked={checked} onChange={onChange} disabled={disabled} color="#2563eb" />
    </span>
  )
}
