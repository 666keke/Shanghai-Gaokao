'use client'

import { useMemo } from 'react'
import { ChevronRight, Eye, EyeOff, Trash2, UserRound } from 'lucide-react'
import { MotionCollapse, MotionDisclosure } from './ui/Motion'
import { useCopy } from '../contexts/LanguageContext'
import { displayScore, fmt, groupYearInfo, requirementLabel, type AdmissionRecord, type Details } from '../lib/admission'

interface Props {
  universityNames: string[]
  data: AdmissionRecord[]
  years: number[]
  mode: 'university' | 'majorGroup'
  details: Details | null
  onRemoveUniversity: (name: string) => void
  onRemoveMajorGroup: (name: string) => void
  seriesColors: string[]
  excludedMajorGroups?: string[]
  onToggleGroupExclusion?: (group: string) => void
  onOpenProfile: (university: string, group?: string) => void
}

interface GroupRow { name: string; university: string; no: string; byYear: Record<number, AdmissionRecord | undefined> }

export default function MajorGroupsTable({
  universityNames, data, years, mode, details, onRemoveUniversity, onRemoveMajorGroup,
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

  const actions = (row: GroupRow) => {
    const hidden = excludedMajorGroups.includes(row.name)
    return (
      <div className="history-actions">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => onOpenProfile(row.university, row.name)} aria-label={`${c('查看档案', 'Open profile')} ${row.name}`}>
          <UserRound className="h-3.5 w-3.5" /><span className="hidden lg:inline">{c('档案', 'Profile')}</span>
        </button>
        {onToggleGroupExclusion && (
          <button type="button" className="btn btn-ghost btn-sm" aria-pressed={hidden} onClick={() => onToggleGroupExclusion(row.name)} aria-label={`${hidden ? c('显示该组', 'Show group') : c('不看该组', 'Hide group')} ${row.name}`}>
            {hidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            <span className="hidden lg:inline">{hidden ? c('显示', 'Show') : c('不看', 'Hide')}</span>
          </button>
        )}
        <button
          type="button"
          className="btn btn-ghost btn-sm hover:!text-[color:var(--reach)]"
          aria-label={`${c('移除', 'Remove')} ${mode === 'university' ? row.university : row.name}`}
          onClick={() => (mode === 'university' ? onRemoveUniversity(row.university) : onRemoveMajorGroup(row.name))}
        >
          <Trash2 className="h-3.5 w-3.5" /><span className="hidden lg:inline">{mode === 'university' ? c('移除院校', 'Remove uni') : c('移除', 'Remove')}</span>
        </button>
      </div>
    )
  }

  return (
    <div>
      <p className="hint mb-3">{c('每格上方为最低投档位次，下方为投档线。点击专业组查看组内专业与招生计划。', 'Each cell: cutoff rank above, cutoff score below. Open a group for its majors and plan.')}</p>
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
                        <h4>{row.no}{c(' 组', ' group')}</h4>
                        {meta(row) && <p className="hint">{meta(row)}</p>}
                      </button>
                      {actions(row)}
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
                    <th scope="col" className="!text-right">{c('操作', 'Actions')}</th>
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
                        <td>{actions(row)}</td>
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
