'use client'

import { useMemo } from 'react'
import { ChevronRight, Eye, EyeOff } from 'lucide-react'
import { MotionCollapse, MotionDisclosure } from './ui/Motion'
import { useCopy } from '../contexts/LanguageContext'
import { displayScore, fmt, groupYearInfo, requirementLabel, type AdmissionRecord, type Details } from '../lib/admission'

interface Props {
  universityNames: string[]
  data: AdmissionRecord[]
  years: number[]
  details: Details | null
  seriesColors: string[]
  excludedMajorGroups?: string[]
  onToggleGroupExclusion?: (group: string) => void
  onOpenProfile: (university: string, group?: string) => void
}

interface GroupRow { name: string; university: string; no: string; byYear: Record<number, AdmissionRecord | undefined> }

export default function MajorGroupsTable({
  universityNames, data, years, details,
  seriesColors, excludedMajorGroups = [], onToggleGroupExclusion, onOpenProfile,
}: Props) {
  const { zh, c } = useCopy()
  const yearsDesc = useMemo(() => [...years].sort((a, b) => b - a), [years])
  const latest = yearsDesc[0]

  const sections = useMemo(() => universityNames.map((name, index) => {
    const rows = new Map<string, GroupRow>()
    for (const r of data) {
      if (r.院校名 !== name) continue
      const row = rows.get(r.组名) || { name: r.组名, university: name, no: r.组号, byYear: {} }
      row.byYear[r.年份] = r
      rows.set(r.组名, row)
    }
    return { name, index, rows: Array.from(rows.values()).sort((a, b) => a.no.localeCompare(b.no, undefined, { numeric: true })) }
  }).filter((s) => s.rows.length > 0), [universityNames, data])

  const meta = (row: GroupRow) => {
    const info = groupYearInfo(details, row.name, latest)
    return [
      info.plan ? c(`${latest} 计划 ${info.plan}`, `${latest} plan ${info.plan}`) : null,
      info.req ? requirementLabel(info.req, zh) : null,
    ].filter(Boolean).join(' · ')
  }

  // The group's name opens its profile and the chips above remove it, so a row only needs its own switch.
  const hideButton = (row: GroupRow) => {
    if (!onToggleGroupExclusion) return null
    const hidden = excludedMajorGroups.includes(row.name)
    return (
      <button type="button" className="btn-ghost btn-sm" aria-pressed={hidden} onClick={() => onToggleGroupExclusion(row.name)} aria-label={`${hidden ? c('显示该组', 'Show group') : c('不看该组', 'Hide group')} ${row.name}`}>
        {hidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
        <span className="hidden lg:inline">{hidden ? c('显示', 'Show') : c('不看', 'Hide')}</span>
      </button>
    )
  }

  return (
    <div>
      <p className="hint mb-3">{c('上为最低位次，下为投档线，点组名看详情。', 'Rank above, cutoff below. Tap a group for details.')}</p>
      {sections.map((section) => (
        <MotionDisclosure key={section.name} className="history-uni card overflow-hidden" defaultOpen>
          <summary>
            <span className="series-dot" style={{ background: seriesColors[section.index % seriesColors.length] }} />
            <h3>{section.name}</h3>
            <span className="meta">{section.rows.length} {c('个组', 'groups')}</span>
            <ChevronRight className="history-chevron h-4 w-4" aria-hidden="true" />
          </summary>
          <div className="history-body">
            <div className="history-cards md:hidden">
              {section.rows.map((row) => {
                const hidden = excludedMajorGroups.includes(row.name)
                return (
                  <article key={row.name} className={`history-card ${hidden ? 'is-ignored' : ''}`}>
                    <div className="history-card-head">
                      <button type="button" className="text-left" onClick={() => onOpenProfile(row.university, row.name)}>
                        <h4>{row.no}{c(' 组', ' group')}<ChevronRight className="h-4 w-4" aria-hidden="true" /></h4>
                        {meta(row) && <p className="hint">{meta(row)}</p>}
                      </button>
                      {hideButton(row)}
                    </div>
                    <MotionCollapse open={!hidden}>
                      <dl className="year-grid">
                        {yearsDesc.map((year) => (
                          <div key={year}>
                            <dt>{year}</dt>
                            <dd className="rank">{fmt(row.byYear[year]?.最低排名)}</dd>
                            <dd className="score">{displayScore(row.byYear[year]?.投档线)}</dd>
                          </div>
                        ))}
                      </dl>
                    </MotionCollapse>
                  </article>
                )
              })}
            </div>
            <div className="history-scroll hidden md:block" tabIndex={0} role="region" aria-label={`${section.name} ${c('逐年数据', 'yearly data')}`}>
              <table className="history-table">
                <caption className="sr-only">{section.name}</caption>
                <thead>
                  <tr>
                    <th scope="col">{c('专业组', 'Group')}</th>
                    {yearsDesc.map((y) => <th key={y} scope="col">{y}</th>)}
                    {onToggleGroupExclusion && <th scope="col"><span className="sr-only">{c('操作', 'Actions')}</span></th>}
                  </tr>
                </thead>
                <tbody>
                  {section.rows.map((row) => {
                    const hidden = excludedMajorGroups.includes(row.name)
                    return (
                      <tr key={row.name} className={hidden ? 'is-ignored' : undefined}>
                        <th scope="row">
                          <button type="button" className="text-left hover:text-[color:var(--brand)]" onClick={() => onOpenProfile(row.university, row.name)}>
                            {row.no}{c(' 组', ' group')}
                            {meta(row) && <span className="group-meta">{meta(row)}</span>}
                          </button>
                        </th>
                        {yearsDesc.map((year) => (
                          <td key={year}>
                            <MotionCollapse open={!hidden}>
                              <div className="rank">{fmt(row.byYear[year]?.最低排名)}</div>
                              <div className="score">{displayScore(row.byYear[year]?.投档线)}</div>
                            </MotionCollapse>
                          </td>
                        ))}
                        {onToggleGroupExclusion && <td>{hideButton(row)}</td>}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </MotionDisclosure>
      ))}
      {data.some((r) => displayScore(r.投档线) === '580+') && (
        <p className="hint mt-4">{c('580+：实际投档分数未公布，位次为 580 分对应的参考值。', '580+: exact cutoff unpublished; rank shown is the 580-point reference.')}</p>
      )}
    </div>
  )
}
