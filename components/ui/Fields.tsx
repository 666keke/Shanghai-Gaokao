'use client'

import type { Ref } from 'react'
import { Hash } from 'lucide-react'
import { GlassInput, type GlassInputProps } from '@/components/liquid-glass/glass-input'
import { GlassSelect } from '@/components/liquid-glass/glass-select'
import { FIELD_BLUR, FIELD_MIRROR, FIELD_SHADOW, FIELD_TINT } from './GlassSetup'
import { useCopy } from '../../contexts/LanguageContext'
import { useLookup } from '../../contexts/LookupContext'

// The kit's field shadow is made for a field floating over imagery; ours stand on flat pages and
// in dialogs, next to other controls, so it is closer and lighter: FIELD_SHADOW.
const OPTICS = { ...FIELD_SHADOW, mirror: FIELD_MIRROR }

/** GlassInput at the site's 48px row height, with its clear button named in the page's language. */
export function TextField({ className = 'w-full', size = 'lg', ...rest }: GlassInputProps) {
  const { c } = useCopy()
  return <GlassInput size={size} tint={FIELD_TINT} blur={FIELD_BLUR} optics={OPTICS} clearLabel={c('清除', 'Clear')} className={className} {...rest} />
}

/** The citywide rank, shared by every page. Focus selects it, so typing replaces it and it needs no clear button. */
export function RankField({ id, ref, disabled }: { id?: string; ref?: Ref<HTMLInputElement>; disabled?: boolean }) {
  const { c } = useCopy()
  const { userRanking, setUserRanking, hydrated } = useLookup()
  return (
    <TextField
      id={id}
      ref={ref}
      start={<Hash />}
      inputMode="numeric"
      autoComplete="off"
      enterKeyHint="search"
      placeholder={c('全市位次', 'Rank')}
      aria-label={c('全市位次', 'Citywide rank')}
      value={hydrated ? userRanking : ''}
      onValueChange={(v) => setUserRanking(v.replace(/[^\d]/g, '').slice(0, 7))}
      onFocus={(e) => e.currentTarget.select()}
      clearable={false}
      disabled={disabled}
      inputClassName="num font-semibold!"
    />
  )
}

/** The reference year, shared by every page. The label is for screen readers; the value says it. */
export function YearField({ years, year, disabled }: { years: number[]; year: number; disabled?: boolean }) {
  const { c } = useCopy()
  const { setSelectedYear } = useLookup()
  return (
    <GlassSelect
      label={<span className="sr-only">{c('参考年份', 'Reference year')}</span>}
      options={years.map((y) => ({ value: String(y), label: <span className="num">{y}</span> }))}
      value={String(year)}
      onValueChange={(v) => v && setSelectedYear(Number(v))}
      disabled={disabled}
      className="relative w-full! gap-0! [&_button]:text-base!"
    />
  )
}

