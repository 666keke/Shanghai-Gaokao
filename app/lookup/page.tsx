'use client'

import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { ArrowUpDown, CalendarDays, ChevronDown, Hash, ListFilter, Search, SearchX, SlidersHorizontal, X } from 'lucide-react'
import { useLookup, type SafetyFilter, type SortKey } from '../../contexts/LookupContext'
import { useCopy } from '../../contexts/LanguageContext'
import { useDisclaimer } from '../../contexts/DisclaimerContext'
import { useMatch } from '../../lib/useMatch'
import { useDetails } from '../../lib/data'
import { ADMITTED_TIERS, ALL_TIERS, TIER_COPY, basisNote, basisShort, displayScore, fmt, groupYearInfo, marginLabel, nameFields, parseRank, rankLabel, requirementLabel, searchBy, type MatchOption } from '../../lib/admission'
import { MotionCollapse } from '../../components/ui/Motion'
import CompareMenu from '../../components/CompareMenu'
import PlanButton from '../../components/plan/PlanButton'
import { usePlan } from '../../contexts/PlanContext'
import DisclaimerBanner from '../../components/DisclaimerBanner'
import SubjectPicker from '../../components/SubjectPicker'
import ShareCardButton, { type CardSpec } from '../../components/ShareCard'
import { useOpenProfile } from '../../components/UniversityProfile'
import PageHeader from '../../components/ui/PageHeader'
import EmptyState from '../../components/ui/EmptyState'
import Segmented from '../../components/ui/Segmented'
import TierIcon from '../../components/ui/TierIcon'

const PAGE = 40

function LookupContent() {
  const { zh, c } = useCopy()
  const { hasAgreed, isLoading } = useDisclaimer()
  const searchParams = useSearchParams()
  const details = useDetails()
  const openProfile = useOpenProfile()
  const {
    hydrated, userRanking, setUserRanking, setSelectedYear, safetyFilter, setSafetyFilter,
    searchTerm, setSearchTerm, sortKey, setSortKey, subjects,
  } = useLookup()
  const { data, rank, year, options, counts, reachable, universities, totalGroups, subjectFilter, excludedBySubject } = useMatch()
  const [limit, setLimit] = useState(PAGE)
  const [showSubjects, setShowSubjects] = useState(false)
  const [stuck, setStuck] = useState(false)
  const [tucked, setTucked] = useState(false)
  const sentinel = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLElement>(null)
  const stuckRef = useRef(false)
  const locked = !isLoading && !hasAgreed
  const invalid = userRanking !== '' && !parseRank(userRanking)

  // URL parameters win over the restored query, once storage has been read.
  useEffect(() => {
    if (!hydrated) return
    const r = searchParams.get('ranking')
    const y = searchParams.get('year')
    const f = searchParams.get('filter') as SafetyFilter | null
    if (r && /^[1-9]\d*$/.test(r)) setUserRanking(r)
    if (y && /^20\d{2}$/.test(y)) setSelectedYear(Number(y))
    if (f && (f === 'all' || (ALL_TIERS as string[]).includes(f))) setSafetyFilter(f)
  }, [hydrated, searchParams, setUserRanking, setSelectedYear, setSafetyFilter])

  useEffect(() => setLimit(PAGE), [rank, year, safetyFilter, searchTerm, sortKey, subjects])

  useEffect(() => {
    const el = sentinel.current
    if (!el) return
    // The bar sticks under the header: 60px on desktop, squeezed to 48px on phones once scrolled.
    const headerEdge = window.matchMedia('(max-width: 1023px)').matches ? 49 : 61
    const observer = new IntersectionObserver(([entry]) => {
      stuckRef.current = !entry.isIntersecting
      setStuck(stuckRef.current)
      if (!stuckRef.current) setTucked(false)
    }, { rootMargin: `-${headerEdge}px 0px 0px 0px` })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Phones: once the bar is stuck, tuck it under the header while scrolling down the results and
  // bring it back on any scroll up. Never while something inside it has focus (typing).
  useEffect(() => {
    const phone = window.matchMedia('(max-width: 1023px)')
    let lastY = window.scrollY
    let frame = 0
    const update = () => {
      frame = 0
      const y = window.scrollY
      const dy = y - lastY
      if (Math.abs(dy) < 8) return
      lastY = y
      const typing = !!bar.current?.contains(document.activeElement)
      setTucked(phone.matches && stuckRef.current && dy > 0 && !typing)
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update) }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (e.key !== '/' || target.closest('input, textarea, select, [contenteditable]')) return
      e.preventDefault()
      document.querySelector<HTMLInputElement>('.field-search input')?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const filtered = useMemo(() => {
    let list = safetyFilter === 'all' ? options.filter((o) => o.tier !== 'notAdmitted') : options.filter((o) => o.tier === safetyFilter)
    list = searchBy(list, searchTerm, (o) => [...nameFields(o.university, details), o.group])
    if (searchTerm.trim()) return list
    if (sortKey === 'margin') list = [...list].sort((a, b) => (a.tier === 'possiblySafe' ? 1 : 0) - (b.tier === 'possiblySafe' ? 1 : 0) || Math.abs(a.margin) - Math.abs(b.margin))
    if (sortKey === 'plan') list = [...list].sort((a, b) => (groupYearInfo(details, b.group, year).plan ?? -1) - (groupYearInfo(details, a.group, year).plan ?? -1))
    return list
  }, [options, safetyFilter, searchTerm, sortKey, details, year])


  const buildCard = (): CardSpec => {
    const filterName = safetyFilter === 'all' ? c('全部可报', 'All reachable') : zh ? TIER_COPY[safetyFilter].zh : TIER_COPY[safetyFilter].en
    const sortName = sortKey === 'margin' ? c('余量最小', 'tightest') : sortKey === 'plan' ? c('计划最多', 'most seats') : c('按位次', 'by rank')
    return {
      zh,
      badge: c('我的全市位次', 'My citywide rank'),
      year: String(year),
      hero: fmt(rank),
      heroSub: c(`${year} 年参考 · ${filterName}${subjectFilter.active ? ' · 已按选科过滤' : ''}`, `${year} reference · ${filterName}${subjectFilter.active ? ' · subject-filtered' : ''}`),
      stat: { value: fmt(reachable), label: c(`个专业组可报 · ${fmt(universities)} 所院校`, `groups reachable · ${fmt(universities)} universities`), percent: totalGroups ? reachable / totalGroups : 0, percentLabel: c('可报占比', 'of all groups') },
      tiers: ADMITTED_TIERS.filter((t) => t !== 'possiblySafe' || counts[t] > 0).map((t) => ({ tier: t, label: zh ? TIER_COPY[t].zh : TIER_COPY[t].en, count: counts[t] })),
      listTitle: c(`${filterName} · ${sortName}`, `${filterName} · ${sortName}`),
      rows: filtered.slice(0, 6).map((o) => {
        const plan = groupYearInfo(details, o.group, year).plan
        return {
          title: `${o.university} ${o.groupNo}${c('组', '')}`,
          sub: [`${c('投档线', 'Cutoff')} ${displayScore(o.cutoff)}`, plan ? c(`计划 ${plan} 人`, `${plan} seats`) : null].filter(Boolean).join(' · '),
          value: rankLabel(o),
          note: o.tier === 'possiblySafe' ? '580+' : marginLabel(o),
          tier: o.tier,
        }
      }),
      footer: c('按往年最低投档位次估算，仅供参考，不构成志愿填报建议', 'Estimated from past cutoff ranks · for reference only'),
      fileName: `gaokao-${year}-${rank}.png`,
    }
  }

  const tierLabel = (t: SafetyFilter) => (t === 'all' ? c('全部', 'All') : zh ? TIER_COPY[t].zh : TIER_COPY[t].en)

  return (
    <main className="page">
      <div className="page-wrap">
        <PageHeader
          icon={<ListFilter />}
          title={c('位次查询', 'Rank lookup')}
          subtitle={c('按往年最低投档位次，列出你可以报考的专业组。', 'Every major group your rank can reach, by past cutoff rank.')}
        />
        <DisclaimerBanner className="mb-4" />

        <div ref={sentinel} aria-hidden="true" />
        <section ref={bar} className={`query-bar ${stuck ? 'is-stuck' : ''}`} data-tucked={tucked || undefined} aria-label={c('查询条件', 'Query')}>
          <div className={`query-grid ${locked ? 'pointer-events-none opacity-50' : ''}`}>
            <label className="field">
              <Hash className="h-4 w-4" />
              <span className="sr-only">{c('全市位次', 'Citywide rank')}</span>
              <input id="ranking" inputMode="numeric" autoComplete="off" placeholder={c('全市位次', 'Your rank')} value={hydrated ? userRanking : ''} onChange={(e) => setUserRanking(e.target.value.replace(/[^\d]/g, '').slice(0, 7))} className="num font-semibold" />
            </label>
            <label className="field">
              <CalendarDays className="h-4 w-4" />
              <span className="sr-only">{c('参考年份', 'Reference year')}</span>
              <select value={year} onChange={(e) => setSelectedYear(Number(e.target.value))} className="font-semibold">
                {data.years.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
              <ChevronDown className="h-4 w-4" />
            </label>
            <label className="field field-search">
              <Search className="h-4 w-4" />
              <span className="sr-only">{c('搜索院校', 'Search')}</span>
              <input type="search" placeholder={c('搜索院校，如 复旦、上交', 'Search universities')} value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
              {!searchTerm && <kbd className="kbd">/</kbd>}
              {searchTerm && <button type="button" className="icon-btn h-7 w-7" aria-label={c('清除搜索', 'Clear search')} onClick={() => setSearchTerm('')}><X className="h-4 w-4" /></button>}
            </label>
          </div>

          <div className="query-tabs">
            <Segmented<SafetyFilter>
              label={c('按类别筛选', 'Filter by tier')}
              value={safetyFilter}
              onChange={setSafetyFilter}
              options={(['all', ...ALL_TIERS] as SafetyFilter[]).filter((t) => t !== 'possiblySafe' || counts.possiblySafe > 0 || safetyFilter === t).map((t) => ({
                value: t,
                label: <span className="seg-label" data-tier={t === 'all' ? undefined : t}>{t !== 'all' && <span className="seg-icon"><TierIcon tier={t} /></span>}{tierLabel(t)}</span>,
                count: fmt(t === 'all' ? reachable : counts[t]),
                tone: t === 'all' ? undefined : t,
              }))}
            />
          </div>
        </section>

        {invalid && <p className="mt-2 text-[13px] text-[color:var(--reach)]">{c('请输入大于 0 的整数位次。', 'Enter a positive whole-number rank.')}</p>}
        {data.error && <p role="alert" className="mt-3 text-sm text-[color:var(--reach)]">{c('数据加载失败，请刷新页面重试。', 'Unable to load data. Refresh to retry.')}</p>}

        {data.loading ? (
          <div className="mt-6 grid gap-2">{Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton h-14" />)}</div>
        ) : !rank ? (
          <EmptyState
            icon={<Hash />}
            title={c('还没有输入位次', 'No rank yet')}
            actions={<button type="button" className="btn btn-primary" disabled={locked} onClick={() => document.getElementById('ranking')?.focus()}><Hash className="h-4 w-4" />{c('输入位次', 'Enter rank')}</button>}
          >
            {c('按往年最低投档位次，列出可报专业组，并分为冲刺、稳妥、安全。', 'Enter your citywide rank to list every reachable group by past cutoff, sorted into reach, moderate and safe.')}
          </EmptyState>
        ) : (
          <>
            <div className="results-meta">
              <span aria-live="polite"><b>{fmt(filtered.length)}</b> {c('个专业组', 'groups')}{subjectFilter.active && excludedBySubject > 0 ? c(`，选科已排除 ${fmt(excludedBySubject)}`, `, ${fmt(excludedBySubject)} hidden by subjects`) : ''}</span>
              <span className="results-tools">
                <button type="button" className="icon-chip" aria-expanded={showSubjects} aria-pressed={subjects.length > 0} onClick={() => setShowSubjects((v) => !v)}>
                  <SlidersHorizontal className="h-4 w-4" />{c('选科', 'Subjects')}{subjects.length > 0 && <span className="num">{subjects.length}/3</span>}
                </button>
                <label className="select-wrap">
                  <span className="sr-only">{c('排序', 'Sort')}</span>
                  <select className="plain-select" value={sortKey} onChange={(e) => setSortKey(e.target.value as SortKey)}>
                    <option value="default">{c('按位次', 'By rank')}</option>
                    <option value="margin">{c('余量最小', 'Tightest')}</option>
                    <option value="plan">{c('计划最多', 'Most seats')}</option>
                  </select>
                  <ArrowUpDown className="h-3.5 w-3.5" />
                </label>
              </span>
            </div>
            <MotionCollapse open={showSubjects}><div className="pb-4"><SubjectPicker /></div></MotionCollapse>

            {filtered.length ? (
              <ul className="plain-list">
                <li className="plain-head" aria-hidden="true">
                  <span>{c('院校 · 专业组', 'University · group')}</span>
                  <span>{c('投档线', 'Cutoff')}</span>
                  <span>{c('计划', 'Seats')}</span>
                  <span>{c('往年位次 / 余量', 'Rank / margin')}</span>
                  <span />
                </li>
                {filtered.slice(0, limit).map((o) => <ResultRow key={o.group} option={o} year={year} onOpen={() => openProfile(o.university, o.group)} />)}
              </ul>
            ) : (
              <EmptyState
                icon={<SearchX />}
                title={c('没有符合条件的专业组', 'No matching groups')}
                actions={<button type="button" className="btn btn-outline" onClick={() => { setSafetyFilter('all'); setSearchTerm('') }}><X className="h-4 w-4" />{c('重置筛选', 'Reset filters')}</button>}
              >
                {c('试试切换类别、清除搜索，或调整选科。', 'Try another tier, clear the search or adjust subjects.')}
              </EmptyState>
            )}

            {filtered.length > limit && (
              <button type="button" className="btn btn-outline mx-auto mt-6 flex" onClick={() => setLimit((l) => l + PAGE)}>
                {c(`显示更多（还有 ${fmt(filtered.length - limit)} 个）`, `Show more (${fmt(filtered.length - limit)} left)`)}
              </button>
            )}

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
              {details?.planNotes[String(year)] ? <p className="hint max-w-[60ch]">{details.planNotes[String(year)]}</p> : <span />}
              <ShareCardButton build={buildCard} disabled={!filtered.length} className="btn btn-outline btn-sm" />
            </div>
          </>
        )}
      </div>
    </main>
  )
}

function ResultRow({ option: o, year, onOpen }: { option: MatchOption; year: number; onOpen: () => void }) {
  const { zh, c } = useCopy()
  const details = useDetails()
  const info = groupYearInfo(details, o.group, year)
  const planned = usePlan().has(o.group)
  const req = info.req && info.req !== '不限科目' ? requirementLabel(info.req, zh) : null
  const basis = basisShort(o, zh)
  // Phones show cutoff and seats inline; desktop moves them into their own columns.
  const sub = [
    `${c('投档线', 'Cutoff')} ${displayScore(o.cutoff)}`,
    info.plan ? c(`计划 ${info.plan} 人`, `${info.plan} seats`) : null,
  ].filter(Boolean).join(' · ')
  return (
    <li className="plain-row" data-tier={o.tier} data-planned={planned || undefined}>
      <button type="button" className="plain-main" onClick={onOpen}>
        <span className="title">{o.university} <span className="text-ink-3">{o.groupNo}{c('组', '')}</span></span>
        <span className="sub sub-mobile">{sub}</span>
        <span className="sub sub-req">
          {req ? c(`限选 ${req}`, `Requires ${req}`) : info.req ? c('不限选科', 'No subject requirement') : <span className="text-ink-3/70">{c('限选未收录', 'Requirement not collected')}</span>}
        </span>
        {basis && <span className="sub sub-basis">{basis}</span>}
      </button>
      <span className="col-cutoff num">{displayScore(o.cutoff)}</span>
      <span className="col-plan num">{info.plan ?? '—'}</span>
      <span className="plain-num" title={basisNote(o, zh) ?? undefined}>
        <span className="num">{rankLabel(o)}</span>
        <span className="margin"><TierIcon tier={o.tier} />{marginLabel(o)}</span>
      </span>
      <span className="row-actions">
        <CompareMenu universityName={o.university} groupName={o.group} />
        <PlanButton group={o.group} />
      </span>
    </li>
  )
}

export default function LookupPage() {
  return (
    <Suspense fallback={<main className="page"><div className="page-wrap pt-10"><div className="skeleton h-40" /></div></main>}>
      <LookupContent />
    </Suspense>
  )
}
