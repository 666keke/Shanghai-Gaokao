'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Check, ClipboardList, Plus, X } from 'lucide-react'
import { usePlan } from '../contexts/PlanContext'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useAdmissionData, useDetails } from '../lib/data'
import {
  classify,
  displayScore,
  fmt,
  groupMajors,
  groupYearInfo,
  parseRank,
  requirementLabel,
  type AdmissionRecord,
} from '../lib/admission'
import { useCopy } from '../contexts/LanguageContext'
import { useLookup } from '../contexts/LookupContext'
import { useCompareBasket } from '../contexts/CompareBasketContext'
import UniLogo from './ui/UniLogo'
import { niceRankAxis, shortRank } from '../lib/chart'
import TierBadge from './ui/TierBadge'

interface ProfileTarget { university: string; group?: string }
const ProfileContext = createContext<(university: string, group?: string) => void>(() => {})

export function useOpenProfile() {
  return useContext(ProfileContext)
}

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<ProfileTarget | null>(null)
  const [open, setOpen] = useState(false)
  const openProfile = useCallback((university: string, group?: string) => {
    setTarget({ university, group })
    setOpen(true)
  }, [])

  return (
    <ProfileContext.Provider value={openProfile}>
      {children}
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="overlay" />
          <Dialog.Content className="sheet sheet-wide" aria-describedby={undefined}>
            {target && <ProfileBody key={`${target.university}|${target.group ?? ''}`} target={target} />}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </ProfileContext.Provider>
  )
}

function ProfileBody({ target }: { target: ProfileTarget }) {
  const { zh, c } = useCopy()
  const { records, years, latestYear } = useAdmissionData()
  const details = useDetails()
  const { userRanking, selectedYear } = useLookup()
  const basket = useCompareBasket()
  const { university, group: focusGroup } = target
  const info = details?.unis[university]
  const rank = parseRank(userRanking)
  const yearsAsc = useMemo(() => [...years].sort((a, b) => a - b), [years])
  const viewYear = years.includes(selectedYear) ? selectedYear : latestYear

  const rows = useMemo(() => records.filter((r) => r.院校名 === university), [records, university])
  const groups = useMemo(() => {
    const map = new Map<string, { name: string; no: string; byYear: Record<number, AdmissionRecord> }>()
    for (const r of rows) {
      const g = map.get(r.组名) || { name: r.组名, no: r.组号, byYear: {} }
      g.byYear[r.年份] = r
      map.set(r.组名, g)
    }
    return Array.from(map.values()).sort((a, b) => {
      const ra = a.byYear[latestYear]?.最低排名 ?? Infinity
      const rb = b.byYear[latestYear]?.最低排名 ?? Infinity
      return ra - rb || a.no.localeCompare(b.no, undefined, { numeric: true })
    })
  }, [rows, latestYear])

  const trend = useMemo(() => yearsAsc.map((year) => {
    const ranks = rows.filter((r) => r.年份 === year && r.最低排名).map((r) => r.最低排名!)
    return { year, avg: ranks.length ? Math.round(ranks.reduce((s, v) => s + v, 0) / ranks.length) : null }
  }), [rows, yearsAsc])

  const latest = rows.filter((r) => r.年份 === latestYear && r.最低排名)
  const best = latest.reduce<AdmissionRecord | null>((m, r) => (!m || r.最低排名! < m.最低排名! ? r : m), null)
  const trendValues = trend.filter((t) => t.avg !== null)
  const axis = niceRankAxis(trendValues.map((t) => t.avg!), 3)
  const delta = trendValues.length >= 2 ? trendValues[trendValues.length - 1].avg! - trendValues[0].avg! : null
  const trendText = delta === null ? '—' : delta < -300 ? c('位次上升', 'Rising') : delta > 300 ? c('位次下降', 'Falling') : c('基本持平', 'Stable')
  const inBasket = basket.hasUniversity(university)

  useEffect(() => {
    if (!focusGroup) return
    const frame = requestAnimationFrame(() => document.getElementById(`profile-group-${focusGroup}`)?.scrollIntoView({ block: 'start' }))
    return () => cancelAnimationFrame(frame)
  }, [focusGroup, groups.length])

  return (
    <>
      <div className="sheet-grip" aria-hidden="true" />
      <div className="sheet-head">
        <Dialog.Title className="sr-only">{university}</Dialog.Title>
        <span className="eyebrow">{c('院校档案', 'University profile')}</span>
        <Dialog.Close className="icon-btn" aria-label={c('关闭', 'Close')}><X className="h-5 w-5" /></Dialog.Close>
      </div>
      <div className="sheet-body">
        <div className="profile-head">
          <UniLogo name={university} size={52} />
          <div className="min-w-0">
            <h3>{university}</h3>
            <p>{info?.f && info.f !== university ? `${info.f} · ` : ''}{groups.length} {c('个专业组', 'major groups')} · {yearsAsc[0]}–{latestYear}</p>
          </div>
        </div>

        <div className="fact-grid">
          <div className="fact"><span>{latestYear} {c('最低位次', 'best rank')}</span><b>{fmt(best?.最低排名)}</b></div>
          <div className="fact"><span>{latestYear} {c('最高投档线', 'top cutoff')}</span><b>{best ? displayScore(best.投档线) : '—'}</b></div>
          <div className="fact"><span>{latestYear} {c('专业组', 'groups')}</span><b>{latest.length || '—'}</b></div>
          <div className="fact"><span>{c('平均位次走势', 'Avg. rank trend')}</span><b>{trendText}</b></div>
        </div>

        {info?.i && <p className="profile-intro">{info.i}</p>}

        {trendValues.length > 1 && (
          <section className="profile-section">
            <h4>{c('各年专业组平均位次', 'Average group rank by year')}<span>{c('越靠上越靠前', 'Higher is better')}</span></h4>
            <div className="h-[180px] rounded-[var(--r)] border border-line px-2 pb-1 pt-3">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trend} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--line)" />
                  <XAxis dataKey="year" tickLine={false} axisLine={false} fontSize={11} stroke="var(--ink-3)" />
                  <YAxis reversed tickLine={false} axisLine={false} fontSize={11} width={44} stroke="var(--ink-3)" domain={axis.domain} ticks={axis.ticks} tickFormatter={(v: number) => shortRank(v, zh)} padding={{ top: 6, bottom: 6 }} />
                  <Tooltip formatter={(v: number) => [fmt(v), c('平均位次', 'Avg. rank')]} labelFormatter={(l) => `${l}`} contentStyle={{ borderRadius: 10, border: '1px solid var(--line)', fontSize: 12 }} />
                  <Line type="monotone" dataKey="avg" stroke="var(--accent)" strokeWidth={2.5} dot={{ r: 3.5, fill: '#fff', stroke: 'var(--accent)', strokeWidth: 2 }} connectNulls isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}

        {info?.p && (
          <section className="profile-section">
            <h4>{c('全校在沪招生计划', 'Total Shanghai plan')}<span>{c('人', 'students')}</span></h4>
            <div className="plan-strip">
              {yearsAsc.map((year) => <div key={year}><span>{year}</span><b>{info.p?.[String(year)] ? fmt(info.p[String(year)]) : '—'}</b></div>)}
            </div>
          </section>
        )}

        <section className="profile-section">
          <h4>{c('专业组', 'Major groups')}<span>{viewYear} {c('计划 · 限选 · 专业；下方为历年位次 / 投档线', 'plan · subjects · majors; ranks / cutoffs below')}</span></h4>
          {groups.map((g) => {
            const current = g.byYear[viewYear]
            const yearInfo = groupYearInfo(details, g.name, viewYear)
            const { majors, candidate } = groupMajors(details, g.name, viewYear, latestYear)
            const tier = rank && current ? classify(current, rank) : null
            const meta = [
              yearInfo.plan ? c(`计划 ${yearInfo.plan} 人`, `Plan ${yearInfo.plan}`) : null,
              yearInfo.req ? c(`限选 ${requirementLabel(yearInfo.req, true)}`, `Requires ${requirementLabel(yearInfo.req, false)}`) : null,
              yearInfo.reconstructed ? c('据专业表重建', 'reconstructed') : null,
            ].filter(Boolean)
            return (
              <article key={g.name} id={`profile-group-${g.name}`} className={`group-block ${focusGroup === g.name ? 'is-focus' : ''}`}>
                <div className="group-block-head">
                  <h5>{g.no}{c(' 组', ' group')}</h5>
                  {tier && <TierBadge tier={tier} />}
                  {candidate && majors.length > 0 && <span className="tag" title={c('专业清单为候选，未经官方逐组确认', 'Candidate list, not officially confirmed')}>{c('候选', 'Candidate')}</span>}
                  <span className="meta num">{current ? `${viewYear} · ${fmt(current.最低排名)}` : `${viewYear} ${c('无记录', 'no record')}`}</span>
                  <PlanToggle group={g.name} />
                </div>
                {meta.length > 0 && <p className="group-plan">{meta.join(' · ')}</p>}
                {majors.length > 0 && <div className="majors">{majors.map((m) => <span key={m} className="tag">{m}</span>)}</div>}
                <div className="years-strip">
                  {yearsAsc.map((year) => {
                    const r = g.byYear[year]
                    return <div key={year}><span>{year}</span><b>{r?.最低排名 ? fmt(r.最低排名) : '—'}</b><em>{r ? displayScore(r.投档线) : '—'}</em></div>
                  })}
                </div>
              </article>
            )
          })}
          {details?.planNotes[String(viewYear)] && <p className="hint mt-3">{details.planNotes[String(viewYear)]}</p>}
        </section>
      </div>
      <div className="sheet-foot">
        <span className="hint">{zh ? '数据仅供参考，以官方公布为准' : 'For reference only; verify with official sources'}</span>
        <button
          type="button"
          className="btn btn-outline"
          aria-pressed={inBasket}
          onClick={() => (inBasket ? basket.removeUniversity(university) : basket.addUniversity(university))}
        >
          {inBasket ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {inBasket ? c('已加入对比', 'In comparison') : c('加入对比', 'Add to compare')}
        </button>
      </div>
    </>
  )
}

function PlanToggle({ group }: { group: string }) {
  const { c } = useCopy()
  const plan = usePlan()
  const added = plan.has(group)
  return (
    <button type="button" className="btn btn-outline btn-sm" aria-pressed={added} onClick={() => plan.toggle(group)}>
      {added ? <Check className="h-3.5 w-3.5" /> : <ClipboardList className="h-3.5 w-3.5" />}
      {added ? c('已在志愿表', 'In plan') : c('加入志愿表', 'Add to plan')}
    </button>
  )
}
