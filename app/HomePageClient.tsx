'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, BookOpenCheck, ChevronDown, ClipboardList, ChevronRight, LineChart, ListFilter, Search, SlidersHorizontal, Sparkles, X } from 'lucide-react'
import { useCopy } from '../contexts/LanguageContext'
import { useDisclaimer } from '../contexts/DisclaimerContext'
import { useLookup } from '../contexts/LookupContext'
import { useMatch } from '../lib/useMatch'
import { ADMITTED_TIERS, TIER_COPY, displayScore, fmt, groupYearInfo, marginLabel, rankLabel } from '../lib/admission'
import { useDetails } from '../lib/data'
import ShareCardButton, { type CardSpec } from '../components/ShareCard'
import { motionEase } from '../lib/motion'
import DisclaimerBanner from '../components/DisclaimerBanner'
import SubjectPicker from '../components/SubjectPicker'
import UniLogo from '../components/ui/UniLogo'
import TierIcon from '../components/ui/TierIcon'
import { useOpenProfile } from '../components/UniversityProfile'
import { MotionCollapse, StateSlot } from '../components/ui/Motion'

const POPULAR = ['复旦大学', '上海交大', '同济大学', '华东师大', '上海财大', '浙江大学', '南京大学', '上海大学']
const BINS = 48

export default function HomePageClient() {
  const { zh, c } = useCopy()
  const { hasAgreed, isLoading } = useDisclaimer()
  const { userRanking, setUserRanking, setSelectedYear, subjects, hydrated } = useLookup()
  const { data, rank, year, counts, reachable, universities, totalGroups, options, subjectFilter } = useMatch()
  const details = useDetails()
  const openProfile = useOpenProfile()
  const [showSubjects, setShowSubjects] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const locked = !isLoading && !hasAgreed
  const href = (filter?: string) => `/lookup?ranking=${rank ?? ''}&year=${year}${filter ? `&filter=${filter}` : ''}`
  const hasResult = !!rank && !data.loading
  const tiers = ADMITTED_TIERS.filter((t) => counts[t] > 0)

  const buildCard = (): CardSpec => ({
    zh,
    badge: c('我的全市位次', 'My citywide rank'),
    year: String(year),
    hero: fmt(rank),
    heroSub: c(`${year} 年参考 · 按往年最低投档位次估算${subjectFilter.active ? ' · 已按选科过滤' : ''}`, `${year} reference · by past cutoff ranks${subjectFilter.active ? ' · subject-filtered' : ''}`),
    stat: { value: fmt(reachable), label: c(`个专业组可报 · ${fmt(universities)} 所院校`, `groups reachable · ${fmt(universities)} universities`), percent: totalGroups ? reachable / totalGroups : 0, percentLabel: c('可报占比', 'of all groups') },
    tiers: ADMITTED_TIERS.filter((t) => t !== 'possiblySafe' || counts[t] > 0).map((t) => ({ tier: t, label: zh ? TIER_COPY[t].zh : TIER_COPY[t].en, count: counts[t] })),
    listTitle: c('离你位次最近的专业组', 'Closest to your rank'),
    rows: options
      .filter((o) => o.tier !== 'notAdmitted' && o.tier !== 'possiblySafe')
      .sort((a, b) => a.margin - b.margin)
      .slice(0, 6)
      .map((o) => {
        const plan = groupYearInfo(details, o.group, year).plan
        return {
          title: `${o.university} ${o.groupNo}${c('组', '')}`,
          sub: [`${c('投档线', 'Cutoff')} ${displayScore(o.cutoff)}`, plan ? c(`计划 ${plan} 人`, `${plan} seats`) : null].filter(Boolean).join(' · '),
          value: rankLabel(o),
          note: marginLabel(o),
          tier: o.tier,
        }
      }),
    footer: c('按往年最低投档位次估算，仅供参考，不构成志愿填报建议', 'Estimated from past cutoff ranks · for reference only'),
    fileName: `gaokao-${year}-${rank}.png`,
  })

  // Desktop: type straight away. Skipped on touch screens so the keyboard doesn't pop up.
  useEffect(() => {
    if (!locked && window.matchMedia('(pointer: fine)').matches) inputRef.current?.focus({ preventScroll: true })
  }, [locked])

  return (
    <main className="page home">
      <div className="page-wrap home-top">
        <DisclaimerBanner className="mb-8" />

        <h1 className="home-title">{c('你的位次，能报哪里', 'Where can your rank take you')}</h1>
        <p className="home-lead">{(() => {
          // Year range follows the data (newest first in data.years).
          const span = data.years.length ? `${data.years[data.years.length - 1]}–${data.years[0]}` : '2020–2026'
          return c(`基于上海本科普通批 ${span} 年投档数据，按往年最低位次估算。`, `Estimated from Shanghai undergraduate-batch cutoff ranks, ${span}.`)
        })()}</p>

        <div className={`home-input ${locked ? 'is-locked' : ''}`}>
          <Search className="h-5 w-5" aria-hidden="true" />
          <input
            ref={inputRef}
            inputMode="numeric"
            autoComplete="off"
            enterKeyHint="search"
            placeholder={c('输入全市位次', 'Your citywide rank')}
            aria-label={c('全市位次', 'Citywide rank')}
            value={hydrated ? userRanking : ''}
            onChange={(e) => setUserRanking(e.target.value.replace(/[^\d]/g, '').slice(0, 7))}
            disabled={locked}
          />
          {userRanking && (
            <button type="button" className="icon-btn" aria-label={c('清除', 'Clear')} onClick={() => { setUserRanking(''); inputRef.current?.focus() }}>
              <X className="h-4 w-4" />
            </button>
          )}
          <label className="year-select">
            <span className="sr-only">{c('参考年份', 'Reference year')}</span>
            <select value={year} onChange={(e) => setSelectedYear(Number(e.target.value))} disabled={locked}>
              {data.years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <ChevronDown className="h-4 w-4" />
          </label>
        </div>

        <Rail />

        <div className="home-tools">
          <button type="button" className="icon-chip" aria-expanded={showSubjects} aria-pressed={subjects.length > 0} onClick={() => setShowSubjects((s) => !s)}>
            <SlidersHorizontal className="h-4 w-4" />{c('选科过滤', 'Subjects')}{subjects.length > 0 && <span className="num">{subjects.length}/3</span>}
          </button>
          {subjectFilter.active && <span className="hint">{c('已按选科过滤', 'Filtered by subjects')}</span>}
        </div>
        <MotionCollapse open={showSubjects}><div className="pt-3"><SubjectPicker /></div></MotionCollapse>

        {hasResult ? (
          <section className="mt-12" aria-live="polite">
            <div className="result-head fade-up">
              <p className="home-summary">
                <b><StateSlot value={fmt(reachable)} /></b>{c('个专业组可报', 'groups reachable')}
                <span> · {fmt(universities)} {c('所院校', 'universities')}</span>
              </p>
              <div className="result-actions">
                <ShareCardButton build={buildCard} disabled={!reachable} className="btn btn-outline" label={c('分享', 'Share')} />
                <Link href={href()} className="btn btn-primary">
                  <ListFilter className="h-4 w-4" />{c('查看完整清单', 'Open full list')}<ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="tierbar mt-5 fade-up" style={{ ['--delay' as string]: '40ms' }} aria-hidden="true">
              {tiers.map((t) => <span key={t} data-tier={t} style={{ flexGrow: counts[t] }} />)}
            </div>

            <ul className="tier-list mt-5">
              {tiers.map((t, i) => (
                <li key={t} className="fade-up" style={{ ['--delay' as string]: `${80 + i * 60}ms` }}>
                  <Link href={href(t)} data-tier={t} className="lift">
                    <span className="tier-icon"><TierIcon tier={t} className="h-[18px] w-[18px]" /></span>
                    <span className="tier-text">
                      <span className="name">{zh ? TIER_COPY[t].zh : TIER_COPY[t].en}</span>
                      <span className="desc" title={zh ? TIER_COPY[t].zhDesc : TIER_COPY[t].enDesc}>{zh ? TIER_COPY[t].zhDesc : TIER_COPY[t].enDesc}</span>
                    </span>
                    <span className="count num">{fmt(counts[t])}</span>
                    <span className="share" aria-hidden="true"><i style={{ width: `${reachable ? Math.max(2, (counts[t] / reachable) * 100) : 0}%` }} /></span>
                    <ChevronRight className="h-4 w-4" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <section className="mt-12" aria-labelledby="popular-title">
            <h2 id="popular-title" className="section-title"><Sparkles />{c('热门院校', 'Popular universities')}</h2>
            <div className="popular">
              {POPULAR.map((name, i) => (
                <button key={name} type="button" className="lift fade-up" style={{ ['--delay' as string]: `${i * 30}ms` }} onClick={() => openProfile(name)}>
                  <UniLogo name={name} size={40} />
                  <span>{name}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        <nav className="quick-links" aria-label={c('更多功能', 'More')}>
          <QuickLink href="/lookup" icon={<ListFilter className="h-[18px] w-[18px]" />} title={c('位次查询', 'Lookup')} text={c('搜索、筛选与排序', 'Search, filter, sort')} />
          <QuickLink href="/trends" icon={<LineChart className="h-[18px] w-[18px]" />} title={c('院校对比', 'Compare')} text={c('多校历年走势', 'Trends side by side')} />
          <QuickLink href="/plan" icon={<ClipboardList className="h-[18px] w-[18px]" />} title={c('志愿表', 'Plan')} text={c('排序与风险检查', 'Order and risk check')} />
          <QuickLink href="/admission" icon={<BookOpenCheck className="h-[18px] w-[18px]" />} title={c('录取规则', 'Rules')} text={c('投档顺序与调剂', 'Filing and adjustment')} />
        </nav>

        {data.error && <p role="alert" className="mt-6 text-sm text-[color:var(--reach)]">{c('数据加载失败，请刷新重试。', 'Failed to load data. Refresh to retry.')}</p>}
      </div>
    </main>
  )
}

function QuickLink({ href, icon, title, text }: { href: string; icon: React.ReactNode; title: string; text: string }) {
  return (
    <Link href={href} className="lift">
      <span className="ql-icon">{icon}</span>
      <span><b>{title}</b><small>{text}</small></span>
      <ChevronRight className="h-4 w-4" />
    </Link>
  )
}

/** Where the rank sits among this year's group cutoff ranks. */
function Rail() {
  const reduced = useReducedMotion()
  const { data, rank, year } = useMatch()
  const { bins, max } = useMemo(() => {
    const ranks = (data.byYear.get(year) || []).map((r) => r.最低排名).filter((r): r is number => !!r)
    const maxRank = ranks.length ? Math.max(...ranks) : 0
    const counts = Array.from({ length: BINS }, () => 0)
    for (const r of ranks) counts[Math.min(BINS - 1, Math.floor(((r - 1) / Math.max(1, maxRank - 1)) * BINS))] += 1
    const top = Math.max(...counts, 1)
    return { bins: counts.map((n) => 0.14 + (n / top) * 0.86), max: maxRank }
  }, [data.byYear, year])
  if (!max) return <div className="rail"><div className="skeleton h-9" /></div>
  const pos = rank ? Math.min(100, Math.max(0, ((rank - 1) / Math.max(1, max - 1)) * 100)) : null
  // Keep the label bubble inside the column at either end.
  const shift = pos === null ? '-50%' : pos < 6 ? '-12%' : pos > 94 ? '-88%' : '-50%'

  return (
    <div className="rail" aria-hidden="true">
      <div className="rail-bars">
        {bins.map((h, i) => <span key={i} className={rank && ((i + 1) / BINS) * max >= rank ? 'on' : ''} style={{ height: `${h * 100}%` }} />)}
        {pos !== null && (
          <motion.i className="rail-marker" initial={false} animate={{ left: `${pos}%` }} transition={{ duration: reduced ? 0 : 0.4, ease: motionEase.arrive }}>
            <span style={{ translate: `${shift} 0` }}>{fmt(rank)}</span>
          </motion.i>
        )}
      </div>
    </div>
  )
}
