'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Reorder, useDragControls, useReducedMotion } from 'framer-motion'
import { AlertOctagon, AlertTriangle, ArrowDown, ArrowDownWideNarrow, ArrowLeft, ArrowRight, ArrowUp, CheckCircle2, ChevronDown, ClipboardList, Download, GripVertical, Lightbulb, Link2, ListFilter, Pencil, PencilLine, Plus, Printer, Trash2, X } from 'lucide-react'
import { useCopy } from '../../contexts/LanguageContext'
import { useLookup } from '../../contexts/LookupContext'
import { useDisclaimer } from '../../contexts/DisclaimerContext'
import { MAX_MAJORS, MAX_SLOTS, newId, usePlan, type PlanSlot } from '../../contexts/PlanContext'
import { buildShareDict, decodePlan, shareTokenFromHash, type SharedPlan } from '../../lib/planShare'
import SharePlanLink from '../../components/plan/SharePlanLink'
import { useAdmissionData, useDetails } from '../../lib/data'
import { TIER_COPY, displayScore, fmt, parseRank, requirementLabel, subjectLabel, type Tier, basisNote, is580OrAbove, marginLabel, rankLabel } from '../../lib/admission'
import { diagnosePlan, sortByMargin, type Diagnosis, type Level, type SlotInfo } from '../../lib/plan'
import PageHeader from '../../components/ui/PageHeader'
import Button from '../../components/ui/Button'
import AddButton from '../../components/ui/AddButton'
import { useConfirm } from '../../components/ui/Confirm'
import { RankField, YearField } from '../../components/ui/Fields'
import EmptyState from '../../components/ui/EmptyState'
import TierBadge from '../../components/ui/TierBadge'
import DisclaimerBanner from '../../components/DisclaimerBanner'
import SubjectPicker, { SubjectToggle } from '../../components/SubjectPicker'
import GroupPicker from '../../components/plan/GroupPicker'
import SlotEditor from '../../components/plan/SlotEditor'
import { MotionCollapse } from '../../components/ui/Motion'
import { useOpenProfile } from '../../components/UniversityProfile'

const LEVEL_ICON = { error: AlertOctagon, warn: AlertTriangle, tip: Lightbulb } as const
const TIER_ORDER: Tier[] = ['notAdmitted', 'risky', 'moderate', 'safe', 'possiblySafe']

export default function PlanPage() {
  const { zh, c } = useCopy()
  const plan = usePlan()
  const data = useAdmissionData()
  const details = useDetails()
  const { hasAgreed, isLoading } = useDisclaimer()
  const { userRanking, setUserRanking, selectedYear, setSelectedYear, subjects, setSubjects } = useLookup()
  const [pickerOpen, setPickerOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [showSubjects, setShowSubjects] = useState(false)
  const rank = parseRank(userRanking)
  const year = data.years.length && !data.years.includes(selectedYear) ? data.latestYear : selectedYear
  const locked = !isLoading && !hasAgreed

  // A shared link (#p=…) opens a read-only view of someone else's plan.
  const [shared, setShared] = useState<SharedPlan | null>(null)
  const [sharedError, setSharedError] = useState(false)
  const [hash, setHash] = useState('')
  // Links reference groups and majors by fingerprint, so decoding waits for the data.
  const dict = useMemo(() => (data.records.length && details ? buildShareDict(data.records, details) : null), [data.records, details])
  useEffect(() => {
    const sync = () => setHash(window.location.hash)
    sync()
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])
  useEffect(() => {
    const token = shareTokenFromHash(hash)
    if (!token) {
      setShared(null)
      setSharedError(hash.startsWith('#p='))
      return
    }
    if (!dict) return
    let alive = true
    decodePlan(token, dict).then((p) => {
      if (!alive) return
      setShared(p)
      setSharedError(!p)
    })
    return () => {
      alive = false
    }
  }, [hash, dict])
  const exitShared = () => {
    history.replaceState(null, '', window.location.pathname + window.location.search)
    setHash('')
    setShared(null)
    setSharedError(false)
  }

  // Evaluate a shared plan with the sharer's rank/year/subjects when included, otherwise the viewer's own.
  const viewSlots = shared ? shared.slots : plan.slots
  const viewRank = shared?.rank ? parseRank(shared.rank) : rank
  const viewYear = shared?.year && data.years.includes(shared.year) ? shared.year : year
  const viewSubjects = shared && shared.subjects.length ? shared.subjects : subjects

  const yearRecords = useMemo(() => data.byYear.get(year) || [], [data.byYear, year])
  const viewRecords = useMemo(() => data.byYear.get(viewYear) || [], [data.byYear, viewYear])
  const records = useMemo(() => new Map(viewRecords.map((r) => [r.组名, r])), [viewRecords])
  const dx = useMemo(
    () => diagnosePlan({ slots: viewSlots, rank: viewRank, year: viewYear, latestYear: data.latestYear, records, history: data.byGroup, details, subjects: viewSubjects, zh }),
    [viewSlots, viewRank, viewYear, data.latestYear, records, details, viewSubjects, zh],
  )

  const importing = useConfirm({
    title: c('替换你的志愿表？', 'Replace your plan?'),
    description: c(`用分享的 ${shared?.slots.length ?? 0} 个志愿替换你现在的 ${plan.slots.length} 个志愿，此操作无法撤销。`, `Your ${plan.slots.length} choices will be replaced with the ${shared?.slots.length ?? 0} shared ones. You can’t undo this.`),
    action: c('替换', 'Replace'),
  })
  const clearing = useConfirm({
    title: c('清空志愿表？', 'Clear the plan?'),
    description: c(`${plan.slots.length} 个志愿将全部移除，此操作无法撤销。`, `All ${plan.slots.length} choices will be removed. You can’t undo this.`),
    action: c('清空', 'Clear'),
  })

  const importShared = async () => {
    if (!shared) return
    if (plan.slots.length && !(await importing.ask())) return
    plan.setSlots(shared.slots.map((s) => ({ ...s, id: newId() })))
    // Adopt the sharer's rank only when the viewer hasn't entered their own.
    if (shared.rank && !rank) {
      setUserRanking(shared.rank)
      if (shared.year) setSelectedYear(shared.year)
      if (shared.subjects.length) setSubjects(shared.subjects)
    }
    exitShared()
  }
  const editingIndex = plan.slots.findIndex((s) => s.id === editingId)
  const editing = editingIndex >= 0 ? plan.slots[editingIndex] : null

  const sortSlots = () => plan.setSlots(sortByMargin(plan.slots, dx.info))
  const clearAll = async () => {
    if (await clearing.ask()) plan.clear()
  }

  return (
    <main className="page">
      <div className="page-wrap no-print">
        <PageHeader
          title={shared ? c('分享的志愿表', 'Shared plan') : c('志愿表', 'Application plan')}
          subtitle={c(`本科普通批 · 最多 ${MAX_SLOTS}\u00a0个院校专业组，按顺序检索投档`, `Undergraduate batch · up to ${MAX_SLOTS} groups, searched in order`)}
          actions={!shared && plan.slots.length > 0 && (
            <>
              <SharePlanLink slots={plan.slots} />
              <Button icon={<Printer />} aria-label={c('打印', 'Print')} onClick={() => window.print()} className="max-sm:w-10 max-sm:gap-0! max-sm:px-0!"><span className="max-sm:hidden">{c('打印', 'Print')}</span></Button>
              <Button icon={<Trash2 />} aria-label={c('清空志愿表', 'Clear plan')} onClick={clearAll} className="w-10 px-0!" />
            </>
          )}
        />
        <DisclaimerBanner className="mb-4" />

        {(shared || sharedError) && (
          <section className={`shared-banner ${sharedError ? 'is-error' : ''}`} aria-live="polite">
            <span className="shared-banner-icon">{sharedError ? <AlertTriangle className="h-5 w-5" /> : <Link2 className="h-5 w-5" />}</span>
            <div className="min-w-0 flex-1">
              {sharedError ? (
                <>
                  <p className="font-semibold text-ink">{c('分享链接无法打开', 'This share link can\'t be opened')}</p>
                  <p className="hint">{c('链接可能不完整，或浏览器版本过旧。请让对方重新复制完整链接。', 'The link may be truncated or the browser too old. Ask for the full link again.')}</p>
                </>
              ) : shared && (
                <>
                  <p className="font-semibold text-ink">{c(`有人分享了 ${shared.slots.length} 个志愿给你`, `Someone shared ${shared.slots.length} choices with you`)}</p>
                  <p className="hint">
                    {shared.rank
                      ? c(`按分享者的位次 ${fmt(Number(shared.rank))} · ${viewYear} 年${shared.subjects.length ? ` · ${shared.subjects.map((x) => subjectLabel(x, true)).join('/')}` : ''} 评估。只读预览，不会改动你的志愿表。`, `Assessed with the sharer's rank ${fmt(Number(shared.rank))} · ${viewYear}. Read-only; your own plan is untouched.`)
                      : c('分享者未附带位次，按你自己的位次评估。只读预览，不会改动你的志愿表。', 'No rank included, so your own rank is used. Read-only; your own plan is untouched.')}
                  </p>
                  {shared.unresolved > 0 && <p className="hint mt-1 text-[color:var(--steady)]">{c(`有 ${shared.unresolved} 项与当前数据无法对应，已略过（可能数据版本不同）。`, `${shared.unresolved} item(s) didn't match the current data and were skipped.`)}</p>}
                </>
              )}
            </div>
            <div className="shared-banner-actions">
              <button type="button" className="btn-ghost btn-sm" onClick={exitShared}><ArrowLeft className="h-4 w-4" />{c('我的志愿表', 'My plan')}</button>
              {shared && <Button variant="primary" size="sm" icon={<Download />} onClick={importShared}>{c('导入为我的志愿表', 'Import as my plan')}</Button>}
            </div>
          </section>
        )}

        {!shared && <>
        <section className={`plan-query ${locked ? 'pointer-events-none opacity-50' : ''}`} aria-label={c('评估条件', 'Assessment inputs')}>
          <RankField disabled={locked} />
          <YearField years={data.years.length ? data.years : [year]} year={year} disabled={locked} />
          <SubjectToggle open={showSubjects} onToggle={() => setShowSubjects((v) => !v)} />
        </section>
        <MotionCollapse open={showSubjects}><div className="pt-3"><SubjectPicker /></div></MotionCollapse>
        </>}

        {viewSlots.length > 0 && <DiagnosisPanel dx={dx} slots={viewSlots} onSort={shared ? undefined : sortSlots} />}

        {shared ? (
          <>
            <div className="plan-toolbar"><span><b className="num">{shared.slots.length}</b> / {MAX_SLOTS} {c('个院校专业组志愿', 'group choices')}</span></div>
            <ol className="slot-list">
              {shared.slots.map((slot, i) => (
                <SlotRow key={slot.id} slot={slot} index={i} count={shared.slots.length} info={dx.info[slot.id]} year={viewYear} readOnly />
              ))}
            </ol>
          </>
        ) : <>
        <div className="plan-toolbar">
          <span><b className="num">{plan.slots.length}</b> / {MAX_SLOTS} {c('个院校专业组志愿', 'group choices')}</span>
          <div className="flex items-center gap-2">
            {plan.slots.length > 1 && rank && (
              <button type="button" className="btn-ghost btn-sm" onClick={sortSlots} aria-label={c('按冲稳保排序', 'Sort reach → safe')} title={c('按往年最低位次从高到低排列：冲刺在前，保底在后', 'Order by past cutoff: reaches first, safeties last')}>
                <ArrowDownWideNarrow className="h-4 w-4" /><span className="max-sm:hidden">{c('按冲稳保排序', 'Sort reach → safe')}</span>
              </button>
            )}
          </div>
        </div>

        {!plan.hydrated || data.loading ? (
          <div className="grid gap-2">{Array.from({ length: 4 }, (_, i) => <div key={i} className="skeleton h-24" />)}</div>
        ) : plan.slots.length === 0 ? (
          <EmptyState
            icon={<ClipboardList />}
            title={c('还没有添加志愿', 'No choices yet')}
            actions={<>
              <Button asChild icon={<ListFilter />}><Link href={rank ? `/lookup?ranking=${rank}&year=${year}` : '/lookup'}>{c('去位次查询', 'Open lookup')}</Link></Button>
              <Button variant="primary" icon={<Plus />} disabled={locked || data.loading} onClick={() => setPickerOpen(true)}>{c('搜索添加', 'Search & add')}</Button>
            </>}
          >
            {c('从位次查询结果点“＋”加入或直接搜索，自动检查冲稳保、排序和选科。', 'Add from lookup results or search here; tier mix, order and subjects are checked.')}
          </EmptyState>
        ) : (
          <Reorder.Group axis="y" values={plan.slots} onReorder={plan.setSlots} className="slot-list" as="ol">
            {plan.slots.map((slot, i) => (
              <SlotRow key={slot.id} slot={slot} index={i} count={plan.slots.length} info={dx.info[slot.id]} year={year} onEdit={() => setEditingId(slot.id)} />
            ))}
          </Reorder.Group>
        )}
        </>}

        <p className="hint mt-8 flex flex-wrap items-center gap-x-1">
          {c('本表为个人草稿，正式志愿以上海市教育考试院志愿填报系统提交为准。', 'This is a personal draft; official applications are submitted in the Shanghai Education Examination Authority system.')}
          <Link href="/admission" className="text-link">{c('看懂投档规则', 'How filing works')}<ArrowRight className="h-3.5 w-3.5" /></Link>
        </p>
      </div>

      <PrintSheet slots={viewSlots} info={dx.info} rank={viewRank} year={viewYear} subjects={viewSubjects} />
      {importing.dialog}
      {clearing.dialog}
      {!shared && plan.hydrated && !data.loading && plan.slots.length > 0 && (
        <AddButton label={plan.slots.length >= MAX_SLOTS ? c(`已满 ${MAX_SLOTS} 个`, `Full (${MAX_SLOTS})`) : c('添加志愿', 'Add a choice')} disabled={locked || plan.slots.length >= MAX_SLOTS} onClick={() => setPickerOpen(true)} />
      )}
      <GroupPicker open={pickerOpen} onOpenChange={setPickerOpen} records={yearRecords} rank={rank} year={year} />
      <SlotEditor slot={editing} index={Math.max(0, editingIndex)} info={editing ? dx.info[editing.id] : undefined} onClose={() => setEditingId(null)} />
    </main>
  )
}

function DiagnosisPanel({ dx, slots, onSort }: { dx: Diagnosis; slots: PlanSlot[]; onSort?: () => void }) {
  const { zh, c } = useCopy()
  const worst = dx.issues[0]?.level
  // Phones show the two most serious points first; the rest is one tap away.
  const [all, setAll] = useState(false)
  return (
    <section className="card plan-dx" aria-label={c('志愿诊断', 'Plan check')}>
      <div className="plan-dx-head">
        <h2>{c('志愿梯度', 'Tier ladder')}</h2>
        <div className="plan-legend">
          {TIER_ORDER.filter((t) => dx.counts[t] > 0).map((t) => (
            <span key={t} data-tier={t}><span className="tier-dot" />{zh ? TIER_COPY[t].zh : TIER_COPY[t].en} <b className="num">{dx.counts[t]}</b></span>
          ))}
          {dx.counts.none > 0 && <span><span className="tier-dot bg-[var(--line-strong)]" />{c('未评估', 'Unrated')} <b className="num">{dx.counts.none}</b></span>}
        </div>
      </div>

      {/* 24 cells, one per 志愿, coloured by tier: reads like a ladder from reach to safe. */}
      <ol className="ladder" aria-hidden="true">
        {Array.from({ length: MAX_SLOTS }, (_, i) => {
          const slot = slots[i]
          const tier = slot ? dx.info[slot.id]?.tier : null
          const wrong = slot && dx.outOfOrder.includes(slot.id)
          return <li key={i} data-tier={tier ?? undefined} className={`${slot ? (tier ? 'is-on' : 'is-unknown') : ''} ${wrong ? 'is-wrong' : ''}`} title={slot ? `${i + 1}. ${slot.group}` : undefined} />
        })}
      </ol>
      <div className="ladder-axis">
        <span>{c('第 1 志愿 · 先检索', 'Choice 1 · searched first')}</span>
        <span className="ladder-hint">{c('建议顺序：冲刺 → 稳妥 → 保底', 'Suggested: reach → moderate → safe')}</span>
        <span>{c('第 24 志愿', 'Choice 24')}</span>
      </div>

      {dx.issues.length === 0 ? (
        <p className="dx-ok"><CheckCircle2 className="h-4 w-4" />{c('梯度和顺序看起来合理。填报前仍需核对当年招生计划和章程。', 'Mix and order look reasonable. Still check this year’s plans and brochures.')}</p>
      ) : (
        <ul className="dx-list">
          {dx.issues.map((issue, i) => {
            const Icon = LEVEL_ICON[issue.level]
            return (
              <li key={issue.key} data-level={issue.level} className={!all && i >= 2 ? 'max-sm:hidden!' : undefined}>
                <Icon className="dx-icon" />
                <div className="min-w-0 flex-1">
                  <p className="dx-title">{issue.title}</p>
                  <p className="dx-detail">{issue.detail}</p>
                </div>
                {issue.action?.kind === 'sort' && onSort && <Button size="sm" icon={<ArrowDownWideNarrow />} onClick={onSort}>{c('一键排序', 'Sort')}</Button>}
                {issue.action?.kind === 'link' && <Button asChild size="sm" icon={<ArrowRight />} iconPosition="end"><Link href={issue.action.href}>{issue.action.label}</Link></Button>}
              </li>
            )
          })}
        </ul>
      )}
      {!all && dx.issues.length > 2 && (
        <button type="button" className="btn-ghost btn-sm dx-more" onClick={() => setAll(true)}>{c(`还有 ${dx.issues.length - 2} 条提示`, `${dx.issues.length - 2} more`)}<ChevronDown className="h-4 w-4" /></button>
      )}
      {worst === 'error' && <span className="sr-only" role="status">{c('志愿表存在需要处理的问题', 'The plan has problems to fix')}</span>}
    </section>
  )
}

function SlotRow({ slot, index, count, info, year, onEdit, readOnly = false }: { slot: PlanSlot; index: number; count: number; info: SlotInfo | undefined; year: number; onEdit?: () => void; readOnly?: boolean }) {
  const { zh, c } = useCopy()
  const plan = usePlan()
  const controls = useDragControls()
  const reduced = useReducedMotion()
  const openProfile = useOpenProfile()
  const university = slot.custom?.university ?? info?.record?.院校名 ?? slot.group.replace(/\(.*\)$/, '')
  const groupNo = slot.custom ? slot.custom.groupNo : info?.record?.组号 ?? slot.group.match(/\((.*)\)$/)?.[1] ?? ''
  const worst: Level | null = info?.flags.some((f) => f.level === 'error') ? 'error' : info?.flags.some((f) => f.level === 'warn') ? 'warn' : null

  return (
    <Wrapper slot={slot} readOnly={readOnly} controls={controls} reduced={!!reduced} level={worst}>
      {!readOnly && <button type="button" className="slot-grip" onPointerDown={(e) => controls.start(e)} aria-label={c('拖动调整顺序', 'Drag to reorder')}>
        <GripVertical className="h-4 w-4" />
      </button>}
      <span className="slot-no num" data-tier={info?.tier ?? undefined}>{String(index + 1).padStart(2, '0')}</span>
      <div className="slot-main">
        <div className="slot-title">
          {slot.custom ? (
            <span className="slot-name">{university} {groupNo && <span>{groupNo}{c('组', '')}</span>}</span>
          ) : (
            <button type="button" onClick={() => openProfile(university, slot.group)}>{university} <span>{groupNo}{c('组', '')}</span></button>
          )}
          {info?.tier && <TierBadge tier={info.tier} basis={info.assessment?.basis} note={info.assessment ? basisNote(info.assessment, zh) : null} />}
          {slot.custom && <span className="tag"><PencilLine className="h-3 w-3" />{c('自定义', 'Custom')}</span>}
        </div>
        <p className="slot-meta">
          {info?.record ? (
            <>
              {c('往年位次', 'Past rank')} <b className="num">{info.assessment ? rankLabel(info.assessment) : `${is580OrAbove(info.record.投档线) ? '≤' : ''}${fmt(info.record.最低排名)}`}</b>
              {info.assessment && <> · <span className="num" data-tier={info.tier ?? undefined} style={{ color: 'var(--t-ink)' }}>{marginLabel(info.assessment)}</span></>}
              {' · '}{c('投档线', 'Cutoff')} {displayScore(info.record.投档线)}
            </>
          ) : slot.custom ? (
            slot.custom.rank ? (
              <>
                {c('参考位次', 'Ref. rank')} <b className="num">{fmt(slot.custom.rank)}</b>{c('（自填）', ' (yours)')}
                {info?.margin !== null && info?.margin !== undefined && <> · <span className="num" data-tier={info.tier ?? undefined} style={{ color: 'var(--t-ink)' }}>{info.margin >= 0 ? '+' : ''}{fmt(info.margin)}</span></>}
              </>
            ) : c('未填参考位次', 'No reference rank')
          ) : c(`${year} 年无记录`, `No ${year} record`)}
          {info?.plan ? c(` · 计划 ${info.plan} 人`, ` · ${info.plan} seats`) : ''}
          {info?.req && <> · <span className={info.reqOk === false ? 'text-[color:var(--reach)] font-semibold' : ''}>{c('限选', 'Requires')} {requirementLabel(info.req, zh)}{info.reqOk === true ? '\u00a0✓' : ''}</span></>}
        </p>
        <button type="button" className="slot-majors" onClick={onEdit} disabled={readOnly}>
          {slot.majors.length ? (
            slot.majors.map((m, i) => <span key={m} className="tag"><b className="num">{i + 1}</b>{m}</span>)
          ) : (
            <span className="slot-empty"><Plus className="h-3.5 w-3.5" />{c('填写专业志愿', 'Add majors')}</span>
          )}
          {slot.majors.length > 0 && slot.majors.length < MAX_MAJORS && <span className="slot-empty"><Plus className="h-3.5 w-3.5" />{MAX_MAJORS - slot.majors.length}</span>}
          <span className={`slot-adjust ${slot.adjust ? '' : 'is-off'}`}>{slot.adjust ? c('服从调剂', 'Adjust: yes') : c('不服从调剂', 'Adjust: no')}</span>
        </button>
        {info && info.flags.length > 0 && (
          <ul className="slot-flags">
            {info.flags.map((f) => {
              const Icon = LEVEL_ICON[f.level]
              return <li key={f.text} data-level={f.level}><Icon className="h-3.5 w-3.5" />{f.text}</li>
            })}
          </ul>
        )}
      </div>
      {/* Phones keep only remove: the majors strip opens the editor, which also moves the choice. */}
      {!readOnly && <div className="slot-actions">
        <button type="button" className="icon-btn max-md:hidden!" disabled={index === 0} onClick={() => plan.move(slot.id, -1)} aria-label={c('上移', 'Move up')}><ArrowUp className="h-4 w-4" /></button>
        <button type="button" className="icon-btn max-md:hidden!" disabled={index === count - 1} onClick={() => plan.move(slot.id, 1)} aria-label={c('下移', 'Move down')}><ArrowDown className="h-4 w-4" /></button>
        <button type="button" className="icon-btn max-md:hidden!" onClick={onEdit} aria-label={c('编辑专业与调剂', 'Edit majors and adjustment')}><Pencil className="h-4 w-4" /></button>
        <button type="button" className="icon-btn hover:!text-[color:var(--reach)]" onClick={() => plan.remove(slot.id)} aria-label={`${c('移除', 'Remove')} ${slot.group}`}><X className="h-4 w-4" /></button>
      </div>}
    </Wrapper>
  )
}

/** Draggable list item in the editor; a plain list item in the read-only shared view. */
function Wrapper({ slot, readOnly, controls, reduced, level, children }: { slot: PlanSlot; readOnly: boolean; controls: ReturnType<typeof useDragControls>; reduced: boolean; level: Level | null; children: React.ReactNode }) {
  if (readOnly) return <li className="slot is-readonly" data-level={level ?? undefined}>{children}</li>
  return (
    <Reorder.Item value={slot} as="li" dragListener={false} dragControls={controls} className="slot" data-level={level ?? undefined} transition={reduced ? { duration: 0 } : undefined}>
      {children}
    </Reorder.Item>
  )
}

/** Printable draft laid out like the official 本科普通批次 sample (表 4): 24 rows, 4 majors, adjustment. */
function PrintSheet({ slots, info, rank, year, subjects }: { slots: PlanSlot[]; info: Record<string, SlotInfo>; rank: number | null; year: number; subjects: string[] }) {
  const { zh, c } = useCopy()
  const today = new Date().toLocaleDateString(zh ? 'zh-CN' : 'en-US')
  return (
    <section className="print-sheet" aria-hidden="true">
      <h1>{c('本科普通批次志愿草稿', 'Undergraduate batch application draft')}</h1>
      <p className="print-meta">
        {c('参照考试院样表格式整理', 'Laid out like the official sample form')} · {c('位次', 'Rank')} {rank ? fmt(rank) : '—'} · {c('参考年份', 'Reference year')} {year}
        {subjects.length ? ` · ${c('选科', 'Subjects')} ${subjects.map((s) => subjectLabel(s, zh)).join('/')}` : ''} · {today}
      </p>
      <table>
        <thead>
          <tr>
            <th rowSpan={2}>{c('志愿序号', 'No.')}</th>
            <th rowSpan={2}>{c('院校专业组代码', 'Group code')}</th>
            <th rowSpan={2}>{c('院校专业组名称', 'Group')}</th>
            {[1, 2, 3, 4].map((n) => <th key={n} colSpan={2}>{c(`专业${n}`, `Major ${n}`)}</th>)}
            <th rowSpan={2}>{c('愿否专业调剂', 'Adjust')}</th>
          </tr>
          <tr>{[1, 2, 3, 4].flatMap((n) => [<th key={`c${n}`}>{c('代码', 'Code')}</th>, <th key={`n${n}`}>{c('名称', 'Name')}</th>])}</tr>
        </thead>
        <tbody>
          {Array.from({ length: MAX_SLOTS }, (_, i) => {
            const s = slots[i]
            return (
              <tr key={i}>
                <td>{i + 1}</td>
                <td>{s?.code ?? ''}</td>
                <td className="name">{s ? s.group : ''}</td>
                {[0, 1, 2, 3].flatMap((m) => [<td key={`c${m}`} />, <td key={`n${m}`} className="name">{s?.majors[m] ?? ''}</td>])}
                <td>{s ? (s.adjust ? c('是', 'Yes') : c('否', 'No')) : ''}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="print-note">
        {c('说明：本表为个人草稿，非官方表格。院校专业组代码与专业代码请按当年《招生专业目录》填写；正式志愿以上海市教育考试院志愿填报系统提交为准。往年位次仅供参考。', 'Note: personal draft, not an official form. Fill group and major codes from this year’s catalogue; applications are only valid when submitted in the official system. Past ranks are for reference only.')}
        {slots.some((s) => info[s.id]?.tier) && ` ${c('梯度', 'Mix')}：${slots.map((s, i) => { const t = info[s.id]?.tier; return `${i + 1} ${t ? (zh ? TIER_COPY[t].zh : TIER_COPY[t].en) : c('未评估', 'n/a')}` }).join(c('，', ', '))}`}
      </p>
    </section>
  )
}
