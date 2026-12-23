'use client'

import { memo, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { ArrowUpDown, Hash, Search, SearchX, X } from 'lucide-react'
import { useLookup, type SafetyFilter, type SortKey } from '../../contexts/LookupContext'
import { useCopy } from '../../contexts/LanguageContext'
import { useDisclaimer } from '../../contexts/DisclaimerContext'
import { useMatch } from '../../lib/useMatch'
import { useDetails } from '../../lib/data'
import { ADMITTED_TIERS, ALL_TIERS, TIER_COPY, basisNote, displayScore, fmt, groupYearInfo, marginLabel, nameFields, parseRank, rankLabel, requirementLabel, requirementShort, searchBy, type MatchOption } from '../../lib/admission'
import { MotionCollapse } from '../../components/ui/Motion'
import CompareMenu from '../../components/CompareMenu'
import PlanButton from '../../components/plan/PlanButton'
import { usePlan } from '../../contexts/PlanContext'
import DisclaimerBanner from '../../components/DisclaimerBanner'
import SubjectPicker, { SubjectToggle } from '../../components/SubjectPicker'
import ShareCardButton, { type CardSpec } from '../../components/ShareCard'
import { useOpenProfile } from '../../components/UniversityProfile'
import PageHeader from '../../components/ui/PageHeader'
import Button from '../../components/ui/Button'
import { RankField, TextField, YearField } from '../../components/ui/Fields'
import { GlassMenu, GlassMenuContent, GlassMenuRadioGroup, GlassMenuRadioItem, GlassMenuTrigger } from '@/components/liquid-glass/glass-menu'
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
    // The bar sticks under the header, whose height includes any notch.
    const headerEdge = (document.querySelector<HTMLElement>('.site-header')?.offsetHeight ?? 64) + 1
    const observer = new IntersectionObserver(([entry]) => {
      stuckRef.current = !entry.isIntersecting
      // Attributes, not state: a scroll must not render the page again.
      bar.current?.toggleAttribute('data-stuck', stuckRef.current)
      if (!stuckRef.current) bar.current?.removeAttribute('data-tucked')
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
      bar.current?.toggleAttribute('data-tucked', phone.matches && stuckRef.current && dy > 0 && !typing)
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
      document.getElementById('lookup-search')?.focus()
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

  const shown = filtered.slice(0, limit)
  // What “≤” means, said once for the list; a group's own details say more.
  const marks = shown.some((o) => o.basis === 'bound') && c('≤ 只公布 580+，实际余量更小', '≤ only 580+ published; the real margin is smaller')
  const sortLabel: Record<SortKey, string> = { default: c('按位次', 'By rank'), margin: c('余量最小', 'Tightest'), plan: c('计划最多', 'Most seats') }

  return (
    <main className="page">
      <div className="page-wrap">
        <PageHeader
          title={c('位次查询', 'Rank lookup')}
          subtitle={c('按往年最低投档位次，列出你可以报考的专业组。', 'Every major group your rank can reach, by past cutoff rank.')}
        />
        <DisclaimerBanner className="mb-4" />

        <div ref={sentinel} aria-hidden="true" />
        <section ref={bar} className="query-bar" aria-label={c('查询条件', 'Query')}>
          <div className={`query-grid ${locked ? 'pointer-events-none opacity-50' : ''}`}>
            <RankField id="ranking" disabled={locked} />
            <YearField years={data.years.length ? data.years : [year]} year={year} disabled={locked} />
            <SubjectToggle open={showSubjects} disabled={locked} onToggle={() => setShowSubjects((v) => !v)} />
            <TextField
              id="lookup-search"
              start={<Search />}
              end={!searchTerm && <kbd className="kbd">/</kbd>}
              enterKeyHint="search"
              autoComplete="off"
              aria-label={c('搜索院校', 'Search')}
              placeholder={c('搜索院校，如 复旦、上交', 'Search universities')}
              value={searchTerm}
              onValueChange={(v) => setSearchTerm(v)}
            />
          </div>

          <MotionCollapse open={showSubjects}><div className="pt-3"><SubjectPicker /></div></MotionCollapse>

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

        {invalid && <p className="mt-2 text-sm text-[color:var(--reach)]">{c('请输入大于 0 的整数位次。', 'Enter a positive whole-number rank.')}</p>}
        {data.error && <p role="alert" className="mt-3 text-sm text-[color:var(--reach)]">{c('数据加载失败，请刷新页面重试。', 'Unable to load data. Refresh to retry.')}</p>}

        {data.loading ? (
          <div className="mt-6 grid gap-2">{Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton h-14" />)}</div>
        ) : !rank ? (
          <EmptyState
            icon={<Hash />}
            title={c('还没有输入位次', 'No rank yet')}
            actions={<Button variant="primary" disabled={locked} icon={<Hash />} onClick={() => document.getElementById('ranking')?.focus()}>{c('输入位次', 'Enter rank')}</Button>}
          >
            {c('按往年最低投档位次，列出可报专业组，并分为冲刺、稳妥、安全。', 'Enter your citywide rank to list every reachable group by past cutoff, sorted into reach, moderate and safe.')}
          </EmptyState>
        ) : (
          <>
            <div className="results-meta">
              <span aria-live="polite"><b>{fmt(filtered.length)}</b> {c('个专业组', 'groups')}{subjectFilter.active && excludedBySubject > 0 && <span className="max-sm:hidden">{c(`，选科已排除 ${fmt(excludedBySubject)}`, `, ${fmt(excludedBySubject)} hidden by subjects`)}</span>}</span>
              <span className="results-tools">
                <GlassMenu>
                  <GlassMenuTrigger aria-label={`${c('排序', 'Sort')}：${sortLabel[sortKey]}`} className="h-10! px-5! text-sm! max-sm:h-11!"><ArrowUpDown />{sortLabel[sortKey]}</GlassMenuTrigger>
                  <GlassMenuContent align="end">
                    <GlassMenuRadioGroup value={sortKey} onValueChange={(v) => setSortKey(v as SortKey)}>
                      {(Object.keys(sortLabel) as SortKey[]).map((k) => <GlassMenuRadioItem key={k} value={k} closeOnSelect>{sortLabel[k]}</GlassMenuRadioItem>)}
                    </GlassMenuRadioGroup>
                  </GlassMenuContent>
                </GlassMenu>
              </span>
            </div>

            {marks && <p className="hint marks-note">{marks}</p>}
            {filtered.length ? (
              <ul className="plain-list">
                <li className="plain-head" aria-hidden="true">
                  <span>{c('院校 · 专业组', 'University · group')}</span>
                  <span>{c('投档线', 'Cutoff')}</span>
                  <span>{c('计划', 'Seats')}</span>
                  <span>{c('往年位次 / 余量', 'Rank / margin')}</span>
                  <span />
                </li>
                {shown.map((o) => <ResultRow key={o.group} option={o} year={year} onOpen={openProfile} />)}
              </ul>
            ) : (
              <EmptyState
                icon={<SearchX />}
                title={c('没有符合条件的专业组', 'No matching groups')}
                actions={<Button icon={<X />} onClick={() => { setSafetyFilter('all'); setSearchTerm('') }}>{c('重置筛选', 'Reset filters')}</Button>}
              >
                {c('试试切换类别、清除搜索，或调整选科。', 'Try another tier, clear the search or adjust subjects.')}
              </EmptyState>
            )}

            {filtered.length > limit && (
              <div className="mt-6 flex justify-center"><Button onClick={() => setLimit((l) => l + PAGE)}>
                {c(`显示更多（还有 ${fmt(filtered.length - limit)} 个）`, `Show more (${fmt(filtered.length - limit)} left)`)}
              </Button></div>
            )}

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
              {details?.planNotes[String(year)] ? <p className="hint max-w-[var(--measure)]">{details.planNotes[String(year)]}</p> : <span />}
              <ShareCardButton build={buildCard} disabled={!filtered.length} size="sm" />
            </div>
          </>
        )}
      </div>
    </main>
  )
}

/** Memoised: typing a rank or a search only draws the rows it changes. */
const ResultRow = memo(function ResultRow({ option: o, year, onOpen }: { option: MatchOption; year: number; onOpen: (university: string, group: string) => void }) {
  const { zh, c } = useCopy()
  const details = useDetails()
  const info = groupYearInfo(details, o.group, year)
  const planned = usePlan().has(o.group)
  const req = info.req && info.req !== '不限科目' ? requirementLabel(info.req, zh) : null
  const score = displayScore(o.cutoff)
  // Phones: one line of what tells groups apart; the subject requirement
  // always shows, in shorthand. Desktop has columns for the figures and room for the requirement.
  const sub = [
    score === '—' ? null : c(`${score} 分`, `${score} pts`),
    info.plan ? c(`${info.plan} 人`, `${info.plan} seats`) : null,
    !info.req ? c('限选未收录', 'Requirement unknown') : req ? c(`限${requirementShort(info.req, true)}`, requirementShort(info.req, false)) : c('不限选科', 'Any subjects'),
  ].filter(Boolean).map((s) => s!.replace(/ /g, '\u00a0')).join('\u00a0· ')
  return (
    <li className="plain-row" data-tier={o.tier} data-planned={planned || undefined}>
      <button type="button" className="plain-main" onClick={() => onOpen(o.university, o.group)}>
        <span className="title">{o.university} <span className="text-ink-3">{o.groupNo}{c('组', '')}</span></span>
        <span className="sub sub-mobile">{sub}</span>
        <span className="sub sub-req">
          {req ? c(`限选 ${req}`, `Requires ${req}`) : info.req ? c('不限选科', 'No subject requirement') : <span className="text-ink-3">{c('限选未收录', 'Requirement not collected')}</span>}
        </span>
      </button>
      <span className="col-cutoff num">{score}</span>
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
})

export default function LookupPage() {
  return (
    <Suspense fallback={<main className="page"><div className="page-wrap pt-10"><div className="skeleton h-40" /></div></main>}>
      <LookupContent />
    </Suspense>
  )
}
