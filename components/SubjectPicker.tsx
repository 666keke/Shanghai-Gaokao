'use client'

import { useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { SUBJECTS, subjectLabel, yearHasRequirements } from '../lib/admission'
import { useDetails, useResolvedYear } from '../lib/data'
import Button from './ui/Button'
import { useCopy } from '../contexts/LanguageContext'
import { useLookup } from '../contexts/LookupContext'

/** True when three subjects are picked and the year publishes group requirements. */
export function useSubjectFilter() {
  const { subjects, selectedYear: chosen } = useLookup()
  const selectedYear = useResolvedYear(chosen)
  const details = useDetails()
  const hasData = yearHasRequirements(details, selectedYear)
  return { active: subjects.length === 3 && hasData, hasData, subjects, details }
}

/** Opens the picker. The third control of the query row on every page; on phones just its word, so the row fits. */
export function SubjectToggle({ open, onToggle, disabled }: { open: boolean; onToggle: () => void; disabled?: boolean }) {
  const { c } = useCopy()
  const { subjects } = useLookup()
  const n = subjects.length
  const word = c('选科', 'Subjects')
  return (
    <Button size="lg" variant={n > 0 ? 'primary' : 'outline'} icon={<SlidersHorizontal className="max-sm:hidden" />} aria-label={n > 0 ? `${word} ${n}/3` : word} aria-expanded={open} disabled={disabled} onClick={onToggle} className="max-sm:gap-0! max-sm:px-4!">
      <span className="sm:hidden">{word}</span>
      <span className="max-sm:hidden">{n > 0 ? `${word} ${n}/3` : word}</span>
    </Button>
  )
}

export default function SubjectPicker({ compact = false }: { compact?: boolean }) {
  const { zh, c } = useCopy()
  const { subjects, setSubjects, selectedYear: chosen } = useLookup()
  const selectedYear = useResolvedYear(chosen)
  const { active, hasData, details } = useSubjectFilter()
  const [limitHit, setLimitHit] = useState(false)

  const toggle = (key: string) => {
    if (subjects.includes(key)) {
      setLimitHit(false)
      setSubjects(subjects.filter((s) => s !== key))
    } else if (subjects.length >= 3) {
      setLimitHit(true)
    } else {
      setLimitHit(false)
      setSubjects([...subjects, key])
    }
  }

  const status = !details
    ? c('正在加载限选数据…', 'Loading subject data…')
    : limitHit
      ? c('最多选择 3 门，先取消一门', 'Pick at most 3 — deselect one first')
      : !hasData
        ? c(`${selectedYear} 年暂无专业组限选数据，选科过滤不生效`, `No subject requirements for ${selectedYear}; filter is off`)
        : active
          ? c(`已按 ${subjects.map((s) => subjectLabel(s, true)).join(' / ')} 过滤；未公布限选的组按可报处理`, `Filtering by ${subjects.map((s) => subjectLabel(s, false)).join(' / ')}; groups without published requirements stay`)
          : subjects.length
            ? c(`已选 ${subjects.length} 门，选满 3 门后开始过滤`, `${subjects.length} of 3 selected`)
            : c('选择 3 门选考科目，按专业组限选过滤', 'Pick your 3 elective subjects to filter by requirement')

  return (
    <div className={compact ? '' : 'grid gap-2'}>
      <div className="subject-panel" role="group" aria-label={c('我的选科', 'My subjects')}>
        {!compact && <span className="mr-1 text-sm font-semibold text-ink-2">{c('选科', 'Subjects')}</span>}
        {SUBJECTS.map((s) => (
          <Button key={s.key} size="sm" variant={subjects.includes(s.key) ? 'primary' : 'outline'} aria-pressed={subjects.includes(s.key)} onClick={() => toggle(s.key)}>
            {zh ? s.zh : s.en}
          </Button>
        ))}
        {subjects.length > 0 && (
          <button type="button" className="btn-ghost btn-sm" onClick={() => { setSubjects([]); setLimitHit(false) }}>
            {c('清除', 'Clear')}
          </button>
        )}
      </div>
      <p className={`subject-status ${active ? 'is-on' : limitHit || (details && !hasData && subjects.length) ? 'is-warn' : ''}`} role="status">
        {status}
      </p>
    </div>
  )
}
