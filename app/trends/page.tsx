'use client'

import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import * as Dialog from '@radix-ui/react-dialog'
import { keepToasts } from '../../lib/utils'
import Link from 'next/link'
import { Building2, Check, Layers, LineChart, ListFilter, Plus, Search, Table2, X } from 'lucide-react'
import { useCopy } from '../../contexts/LanguageContext'
import { useDisclaimer } from '../../contexts/DisclaimerContext'
import { useCompareBasket } from '../../contexts/CompareBasketContext'
import { useAdmissionData, useDetails } from '../../lib/data'
import { SERIES_COLORS, fmt, nameFields, searchBy } from '../../lib/admission'
import { motionEase, motionTime } from '../../lib/motion'
import { PanelSwap, StateSlot } from '../../components/ui/Motion'
import EmptyState from '../../components/ui/EmptyState'
import Segmented from '../../components/ui/Segmented'
import dynamic from 'next/dynamic'
import { averageRankByYear } from '../../lib/chart'
import MajorGroupsTable from '../../components/MajorGroupsTable'
import DisclaimerBanner from '../../components/DisclaimerBanner'
import ShareCardButton, { type CardSpec } from '../../components/ShareCard'
import { useOpenProfile } from '../../components/UniversityProfile'
import PageHeader from '../../components/ui/PageHeader'

// The chart library loads with the chart, not with the page.
const MultiTrendChart = dynamic(() => import('../../components/MultiTrendChart'), { ssr: false, loading: () => <div className="skeleton h-[300px]" /> })

type Mode = 'university' | 'majorGroup'
type Panel = 'trend' | 'history'
const MAX = 6

export default function ComparePage() {
  const { zh, c } = useCopy()
  const reduced = useReducedMotion()
  const { hasAgreed, isLoading } = useDisclaimer()
  const basket = useCompareBasket()
  const data = useAdmissionData()
  const details = useDetails()
  const openProfile = useOpenProfile()
  const [mode, setMode] = useState<Mode>('university')
  const [panel, setPanel] = useState<Panel>('trend')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [excluded, setExcluded] = useState<string[]>([])

  useEffect(() => {
    const sync = () => window.location.hash === '#major-groups' && setMode('majorGroup')
    sync()
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])

  const selected = mode === 'university' ? basket.universities : basket.majorGroups
  const remove = (name: string) => (mode === 'university' ? basket.removeUniversity(name) : basket.removeMajorGroup(name))
  const universityOf = (name: string) => (mode === 'university' ? name : name.replace(/\(.*\)$/, ''))

  const chartData = useMemo(() => {
    if (mode !== 'university' || excluded.length === 0) return data.records
    const set = new Set(excluded)
    return data.records.filter((r) => !set.has(r.组名))
  }, [data.records, excluded, mode])

  const ignoredGroups = useMemo(
    () => (mode === 'university' ? excluded.filter((g) => basket.universities.includes(g.replace(/\(.*\)$/, ''))) : []),
    [excluded, basket.universities, mode],
  )

  const groupRecords = useMemo(() => data.records.filter((r) => basket.majorGroups.includes(r.组名)), [data.records, basket.majorGroups])
  const groupUniversities = useMemo(() => Array.from(new Set(groupRecords.map((r) => r.院校名))), [groupRecords])

  const buildCard = (): CardSpec => {
    const yearsAsc = [...data.years].sort((a, b) => a - b)
    const label = (name: string) => (mode === 'majorGroup' ? name.replace(/\((.*)\)$/, ' $1') : name)
    const names = selected.map(label)
    const series = selected.map((name) => averageRankByYear(chartData, name, mode, yearsAsc))
    return {
      zh,
      badge: mode === 'university' ? c('院校位次对比', 'University face-off') : c('专业组位次对比', 'Major group face-off'),
      year: `${yearsAsc[0]}–${yearsAsc[yearsAsc.length - 1]}`,
      hero: c('位次 PK', 'Face-off'),
      heroSub: names.join(' · '),
      chart: { years: yearsAsc, series: series.map((points, i) => ({ name: names[i], values: points.map((p) => p.value) })) },
      listTitle: c(`${data.latestYear} 年位次 · 越小越靠前`, `${data.latestYear} rank · lower is better`),
      rows: selected.map((_, i) => {
        const known = series[i].filter((p) => p.value !== null)
        const latest = known[known.length - 1]?.value ?? null
        const first = known[0]?.value ?? null
        const delta = latest !== null && first !== null && known.length > 1 ? latest - first : null
        const trend = delta === null ? undefined : delta < -300 ? 'up' as const : delta > 300 ? 'down' as const : 'flat' as const
        return {
          title: names[i],
          sub: known.slice(-3).map((p) => `${String(p.year).slice(2)}′ ${fmt(p.value)}`).join(' · '),
          value: fmt(latest),
          note: trend === 'up' ? c('位次上升', 'Rising') : trend === 'down' ? c('位次下降', 'Falling') : trend === 'flat' ? c('基本持平', 'Stable') : undefined,
          trend,
        }
      }),
      footer: c('数据来自历年公开投档资料，仅供参考，不构成志愿填报建议', 'Historical public data · for reference only'),
      fileName: `gaokao-compare-${mode}.png`,
    }
  }

  return (
    <main className="page">
      <div className="page-wrap">
        <PageHeader
          icon={<LineChart />}
          title={c('院校对比', 'Compare')}
          subtitle={c('最多 6 所院校或 6 个专业组，对比历年位次走势。', 'Up to 6 universities or groups, side by side across years.')}
        />
        <DisclaimerBanner className="mb-4" />

        <section aria-label={c('对比对象', 'Comparison set')}>
          <div className="library-toolbar">
            <Segmented<Mode>
              label={c('对比类型', 'Comparison type')}
              value={mode}
              onChange={(m) => { setMode(m); history.replaceState(null, '', m === 'majorGroup' ? '#major-groups' : location.pathname) }}
              options={[
                { value: 'university', label: <span className="seg-label"><span className="seg-icon"><Building2 /></span>{c('院校', 'Universities')}</span>, count: basket.universities.length || undefined },
                { value: 'majorGroup', label: <span className="seg-label"><span className="seg-icon"><Layers /></span>{c('专业组', 'Major groups')}</span>, count: basket.majorGroups.length || undefined },
              ]}
            />
            <div className="flex items-center gap-2">
              <ShareCardButton build={buildCard} disabled={!selected.length || data.loading} className="btn btn-outline" label={c('分享', 'Share')} />
              <button type="button" className="btn btn-primary" disabled={!hasAgreed || isLoading || data.error} onClick={() => setPickerOpen(true)}>
                <Plus className="h-4 w-4" />{c('添加', 'Add')}
              </button>
            </div>
          </div>
          {selected.length > 0 && (
            <div className="selection-strip" aria-label={c('已选对比项', 'Selected')}>
              <AnimatePresence initial={false}>
                {selected.map((name, i) => (
                  <motion.span
                    key={name}
                    layout="position"
                    className="sel-chip"
                    initial={reduced ? false : { opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: reduced ? 0 : motionTime.feedback, ease: motionEase.arrive }}
                  >
                    <span className="series-dot ml-2" style={{ background: SERIES_COLORS[i % SERIES_COLORS.length] }} />
                    <button type="button" className="sel-chip-name" onClick={() => openProfile(universityOf(name), mode === 'majorGroup' ? name : undefined)}>{name}</button>
                    <button type="button" className="sel-chip-x" aria-label={`${c('移除', 'Remove')} ${name}`} onClick={() => remove(name)}><X className="h-3.5 w-3.5" /></button>
                  </motion.span>
                ))}
              </AnimatePresence>
            </div>
          )}
          {data.error && <p role="alert" className="mt-3 text-sm text-[color:var(--reach)]">{c('数据加载失败，请刷新重试。', 'Unable to load data. Refresh to retry.')}</p>}
        </section>

        {data.loading ? (
          <div className="skeleton mt-6 h-80" />
        ) : selected.length === 0 ? (
          <EmptyState
            icon={mode === 'university' ? <Building2 /> : <Layers />}
            title={mode === 'university' ? c('还没有选择院校', 'No universities yet') : c('还没有选择专业组', 'No major groups yet')}
            actions={<>
              <Link href="/lookup" className="btn btn-outline"><ListFilter className="h-4 w-4" />{c('去位次查询', 'Open lookup')}</Link>
              <button type="button" className="btn btn-primary" disabled={!hasAgreed || isLoading} onClick={() => setPickerOpen(true)}><Plus className="h-4 w-4" />{c('搜索添加', 'Search & add')}</button>
            </>}
          >
            {c('搜索全称或简称添加，或在位次查询结果里点“对比”，最多 6 项。', 'Search by full name or abbreviation, or use “Compare” on lookup results. Up to 6.')}
          </EmptyState>
        ) : (
          <>
            <div className="tabs-line" role="tablist" aria-label={c('数据视图', 'Data view')}>
              {(['trend', 'history'] as const).map((p) => (
                <button
                  key={p}
                  id={`tab-${p}`}
                  type="button"
                  role="tab"
                  aria-selected={panel === p}
                  aria-controls="compare-panel"
                  tabIndex={panel === p ? 0 : -1}
                  onClick={() => setPanel(p)}
                  onKeyDown={(e) => {
                    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return
                    e.preventDefault()
                    const next = panel === 'trend' ? 'history' : 'trend'
                    setPanel(next)
                    document.getElementById(`tab-${next}`)?.focus()
                  }}
                >
                  {panel === p && <motion.span layoutId="compare-tab" className="tab-underline" transition={{ duration: reduced ? 0 : motionTime.surface, ease: motionEase.travel }} />}
                  {p === 'trend' ? <LineChart /> : <Table2 />}
                  {p === 'trend' ? c('位次走势', 'Trend') : c('逐年数据', 'Yearly data')}
                </button>
              ))}
              <span><StateSlot value={selected.length} /> / {MAX}</span>
            </div>
            <section id="compare-panel" role="tabpanel" aria-labelledby={`tab-${panel}`}>
              <PanelSwap value={`${mode}-${panel}`}>
                {panel === 'trend' ? (
                  <div className="card card-pad">
                    <MultiTrendChart items={selected} data={chartData} mode={mode} years={data.years} />
                    {ignoredGroups.length > 0 && (
                      <p className="ignored-note" role="status">{c('已忽略：', 'Ignored: ')}{ignoredGroups.join('、')}{c('（不计入当前走势）', ' (excluded from this chart)')}</p>
                    )}
                  </div>
                ) : (
                  <MajorGroupsTable
                    universityNames={mode === 'university' ? basket.universities : groupUniversities}
                    data={mode === 'university' ? data.records : groupRecords}
                    years={data.years}
                    mode={mode}
                    details={details}
                    onRemoveUniversity={basket.removeUniversity}
                    onRemoveMajorGroup={basket.removeMajorGroup}
                    seriesColors={SERIES_COLORS}
                    excludedMajorGroups={mode === 'university' ? excluded : []}
                    onToggleGroupExclusion={mode === 'university' ? (g) => setExcluded((cur) => (cur.includes(g) ? cur.filter((x) => x !== g) : [...cur, g])) : undefined}
                    onOpenProfile={openProfile}
                  />
                )}
              </PanelSwap>
            </section>
          </>
        )}
      </div>

      <Picker open={pickerOpen} onOpenChange={setPickerOpen} mode={mode} />
    </main>
  )
}

function Picker({ open, onOpenChange, mode }: { open: boolean; onOpenChange: (open: boolean) => void; mode: Mode }) {
  const { c } = useCopy()
  const data = useAdmissionData()
  const details = useDetails()
  const basket = useCompareBasket()
  const [query, setQuery] = useState('')
  useEffect(() => { if (open) setQuery('') }, [open, mode])

  const groups = useMemo(() => {
    const map = new Map<string, { name: string; university: string; no: string }>()
    for (const r of data.records) if (!map.has(r.组名)) map.set(r.组名, { name: r.组名, university: r.院校名, no: r.组号 })
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
  }, [data.records])

  const candidates = useMemo(() => {
    if (mode === 'university') {
      return searchBy(data.universities, query, (u) => nameFields(u, details)).slice(0, 80).map((u) => ({ key: u, university: u, label: u, sub: details?.unis[u]?.f !== u ? details?.unis[u]?.f : undefined }))
    }
    return searchBy(groups, query, (g) => [g.name, ...nameFields(g.university, details)]).slice(0, 80).map((g) => ({ key: g.name, university: g.university, label: g.name, sub: details?.unis[g.university]?.f }))
  }, [mode, data.universities, groups, query, details])

  const selected = mode === 'university' ? basket.universities : basket.majorGroups
  const toggle = (key: string) => {
    if (mode === 'university') return selected.includes(key) ? basket.removeUniversity(key) : basket.addUniversity(key)
    return selected.includes(key) ? basket.removeMajorGroup(key) : basket.addMajorGroup(key)
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content onInteractOutside={keepToasts} className="sheet">
          <div className="sheet-grip" aria-hidden="true" />
          <div className="sheet-head">
            <Dialog.Title>{mode === 'university' ? c('添加院校', 'Add universities') : c('添加专业组', 'Add major groups')}</Dialog.Title>
            <Dialog.Close className="icon-btn" aria-label={c('关闭', 'Close')}><X className="h-5 w-5" /></Dialog.Close>
          </div>
          <Dialog.Description className="sr-only">{c('搜索并选择对比项，最多 6 项。', 'Search and select up to six items.')}</Dialog.Description>
          <div className="px-5 pb-3">
            <label className="field">
              <Search className="h-4 w-4" />
              <input autoFocus type="search" aria-label={c('搜索', 'Search')} placeholder={c('全称或简称，如 上交、华师大', 'Full name or abbreviation')} value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
          </div>
          <div className="sheet-body min-h-[200px] pb-2">
            <div className="picker-list">
              {candidates.map((item) => {
                const on = selected.includes(item.key)
                return (
                  <button key={item.key} type="button" className="picker-item" aria-pressed={on} onClick={() => toggle(item.key)}>
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{item.label}</span>
                      {item.sub && <span className="sub truncate">{item.sub}</span>}
                    </span>
                    <span className="check">{on ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5 text-ink-3" />}</span>
                  </button>
                )
              })}
              {candidates.length === 0 && <p className="py-10 text-center text-sm text-ink-3">{c('没有找到，试试其他名称', 'No matches. Try another name.')}</p>}
            </div>
          </div>
          <div className="sheet-foot">
            <span className="text-sm text-ink-2"><b className="num text-ink"><StateSlot value={selected.length} /></b> / {MAX} {c('已选', 'selected')}</span>
            <Dialog.Close className="btn btn-primary min-w-[120px]">{c('完成', 'Done')}</Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
