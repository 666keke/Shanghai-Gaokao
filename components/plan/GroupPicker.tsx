'use client'

import { useEffect, useMemo, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { keepToasts } from '../../lib/utils'
import { ArrowLeft, Check, PencilLine, Plus, Search, X } from 'lucide-react'
import { useCopy } from '../../contexts/LanguageContext'
import { MAX_SLOTS, customGroupKey, usePlan } from '../../contexts/PlanContext'
import { useAdmissionData, useDetails } from '../../lib/data'
import { SUBJECTS, TIER_COPY, assess, basisNote, displayScore, fmt, groupYearInfo, is580OrAbove, nameFields, rankLabel, searchBy, type AdmissionRecord, type Tier } from '../../lib/admission'
import Segmented from '../ui/Segmented'
import TierIcon from '../ui/TierIcon'
import UniLogo from '../ui/UniLogo'

type Filter = 'all' | 'risky' | 'moderate' | 'safe'

/** Search this year's groups and toggle them into the plan. */
export default function GroupPicker({ open, onOpenChange, records, rank, year }: { open: boolean; onOpenChange: (v: boolean) => void; records: AdmissionRecord[]; rank: number | null; year: number }) {
  const { zh, c } = useCopy()
  const plan = usePlan()
  const details = useDetails()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [mode, setMode] = useState<'search' | 'custom'>('search')
  useEffect(() => { if (open) { setQuery(''); setMode('search') } }, [open])

  const { byGroup } = useAdmissionData()

  const rows = useMemo(() => {
    let list = records
      .filter((r) => r.最低排名)
      .map((r) => {
        const a = rank ? assess(r, rank, byGroup.get(r.组名)) : null
        return { r, a, tier: a?.tier ?? null }
      })
    if (rank && filter !== 'all') list = list.filter((x) => x.tier === filter)
    list.sort((x, y) => (x.a?.rank ?? x.r.最低排名!) - (y.a?.rank ?? y.r.最低排名!))
    list = searchBy(list, query, (x) => [...nameFields(x.r.院校名, details), x.r.组名])
    return list.slice(0, 80)
  }, [records, rank, filter, query, details, byGroup])

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content onInteractOutside={keepToasts} className="sheet">
          <div className="sheet-grip" aria-hidden="true" />
          <div className="sheet-head">
            <div className="flex min-w-0 items-center gap-1">
              {mode === 'custom' && <button type="button" className="icon-btn -ml-2" onClick={() => setMode('search')} aria-label={c('返回搜索', 'Back to search')}><ArrowLeft className="h-5 w-5" /></button>}
              <Dialog.Title>{mode === 'custom' ? c('自定义专业组', 'Custom group') : c('添加院校专业组', 'Add major groups')}</Dialog.Title>
            </div>
            <Dialog.Close className="icon-btn" aria-label={c('关闭', 'Close')}><X className="h-5 w-5" /></Dialog.Close>
          </div>
          <Dialog.Description className="sr-only">{c(`搜索 ${year} 年的专业组并加入志愿表`, `Search ${year} groups and add them to the plan`)}</Dialog.Description>
          {mode === 'custom' ? (
            <CustomGroupForm initialName={query} records={records} rank={rank} onDone={() => setMode('search')} />
          ) : (<>
          <div className="grid gap-3 px-5 pb-3">
            <div className="flex gap-2">
            <label className="field flex-1">
              <Search className="h-4 w-4" />
              <input autoFocus type="search" aria-label={c('搜索', 'Search')} placeholder={c('院校全称或简称，如 复旦、上交', 'University name or abbreviation')} value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
            <button type="button" className="btn btn-outline" onClick={() => setMode('custom')} title={c('数据中没有的专业组，可手动添加', 'Add a group that is not in the data')}>
              <PencilLine className="h-4 w-4" /><span className="hidden sm:inline">{c('自定义', 'Custom')}</span>
            </button>
            </div>
            {rank && (
              <Segmented<Filter>
                label={c('按类别筛选', 'Filter by tier')}
                value={filter}
                onChange={setFilter}
                options={(['all', 'risky', 'moderate', 'safe'] as Filter[]).map((f) => ({
                  value: f,
                  tone: f === 'all' ? undefined : f,
                  label: f === 'all' ? c('全部', 'All') : <span className="seg-label" data-tier={f}><span className="seg-icon"><TierIcon tier={f as Tier} /></span>{zh ? TIER_COPY[f as Tier].zh : TIER_COPY[f as Tier].en}</span>,
                }))}
              />
            )}
          </div>
          <div className="sheet-body min-h-[220px] pb-2">
            <div className="picker-list">
              {rows.map(({ r, a, tier }) => {
                const on = plan.has(r.组名)
                const seats = groupYearInfo(details, r.组名, year).plan
                return (
                  <button key={r.组名} type="button" className="picker-item" aria-pressed={on} onClick={() => plan.toggle(r.组名)}>
                    <UniLogo name={r.院校名} size={32} />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{r.院校名} <span className="font-normal text-ink-3">{r.组号}{c('组', '')}</span></span>
                      <span className="sub">
                        {c('往年位次', 'Past rank')} {a ? rankLabel(a) : `${is580OrAbove(r.投档线) ? '≤' : ''}${fmt(r.最低排名)}`} · {c('投档线', 'cutoff')} {displayScore(r.投档线)}{seats ? c(` · 计划 ${seats} 人`, ` · ${seats} seats`) : ''}
                      </span>
                    </span>
                    {tier && <span className="tier-badge ml-auto" data-tier={tier} title={(a && basisNote(a, zh)) ?? undefined}><span className="tier-dot" />{zh ? TIER_COPY[tier].zh : TIER_COPY[tier].en}</span>}
                    <span className={`check ${tier ? 'ml-2' : ''}`}>{on ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5 text-ink-3" />}</span>
                  </button>
                )
              })}
              {rows.length === 0 && (
                <div className="grid justify-items-center gap-3 py-10 text-center text-sm text-ink-3">
                  <p>{c('数据中没有找到。新增或改名的专业组可以手动添加。', 'Not in the data. New or renamed groups can be added by hand.')}</p>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setMode('custom')}><PencilLine className="h-4 w-4" />{c('添加自定义专业组', 'Add a custom group')}</button>
                </div>
              )}
            </div>
          </div>
          </>)}
          <div className="sheet-foot">
            <span className="text-sm text-ink-2"><b className="num text-ink">{plan.slots.length}</b> / {MAX_SLOTS} {c('个志愿', 'choices')}</span>
            <Dialog.Close className="btn btn-primary min-w-[112px]">{c('完成', 'Done')}</Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** Hand-entered group: name, number, optional reference rank and subject requirement. */
function CustomGroupForm({ initialName, records, rank, onDone }: { initialName: string; records: AdmissionRecord[]; rank: number | null; onDone: () => void }) {
  const { zh, c } = useCopy()
  const plan = usePlan()
  const [university, setUniversity] = useState(initialName.trim())
  const [groupNo, setGroupNo] = useState('')
  const [refRank, setRefRank] = useState('')
  const [subjects, setSubjects] = useState<string[]>([])
  const [all, setAll] = useState(true)
  const key = customGroupKey(university, groupNo)
  const match = records.find((r) => r.组名 === key)
  const req = subjects.length ? subjects.join(subjects.length > 1 && !all ? '或' : '和') : ''
  const rankValue = /^[1-9]\d{0,6}$/.test(refRank) ? Number(refRank) : null

  const submit = () => {
    if (!university.trim()) return
    const result = match ? plan.add(match.组名) : plan.add(key, { university: university.trim(), groupNo: groupNo.trim(), rank: rankValue, req })
    if (result === 'added') onDone()
  }

  return (
    <form className="sheet-body grid content-start gap-5 pb-2" onSubmit={(e) => { e.preventDefault(); submit() }}>
      <p className="hint">{c('适用于数据中没有的专业组，例如今年新增或调整的组。信息请以当年《招生专业目录》为准。', 'For groups missing from the data, such as new ones this year. Use the current official catalogue.')}</p>
      <div className="grid grid-cols-[minmax(0,1fr)_112px] gap-3">
        <label>
          <span className="editor-label">{c('院校名称', 'University')}<span>{c('必填', 'required')}</span></span>
          <span className="field"><input autoFocus value={university} onChange={(e) => setUniversity(e.target.value.slice(0, 40))} placeholder={c('如 上海科技大学', 'e.g. ShanghaiTech')} required /></span>
        </label>
        <label>
          <span className="editor-label">{c('组号', 'Group')}</span>
          <span className="field"><input value={groupNo} onChange={(e) => setGroupNo(e.target.value.replace(/[^\dA-Za-z]/g, '').slice(0, 6))} placeholder="01" className="num" /></span>
        </label>
      </div>
      {match && (
        <p className="custom-match"><Check className="h-4 w-4" />{c(`数据中已有 ${match.组名}，将直接加入该专业组（含往年位次）。`, `${match.组名} exists in the data and will be added with its history.`)}</p>
      )}
      {!match && (
        <>
          <label>
            <span className="editor-label">{c('参考位次', 'Reference rank')}<span>{c('选填 · 用于判断冲稳保', 'optional · places it on the ladder')}</span></span>
            <span className="field"><input inputMode="numeric" value={refRank} onChange={(e) => setRefRank(e.target.value.replace(/[^\d]/g, '').slice(0, 7))} placeholder={c('预计最低录取位次，如 15000', 'Expected cutoff rank, e.g. 15000')} className="num" /></span>
            {rankValue && rank && (
              <span className="hint mt-1.5 block">
                {c('相对你的位次', 'Versus your rank')} {rankValue - rank >= 0 ? '+' : ''}{fmt(rankValue - rank)} · {(() => { const t = rankValue - rank < 0 ? 'notAdmitted' : rankValue - rank > 1000 ? 'safe' : rankValue - rank > 500 ? 'moderate' : 'risky'; return zh ? TIER_COPY[t].zh : TIER_COPY[t].en })()}
              </span>
            )}
          </label>
          <div>
            <span className="editor-label">{c('选科要求', 'Subject requirement')}<span>{subjects.length ? (zh ? req.replace(/生物学/g, '生物') : req) : c('不限', 'None')}</span></span>
            <div className="flex flex-wrap gap-2">
              {SUBJECTS.map((sub) => (
                <button key={sub.key} type="button" className="chip" aria-pressed={subjects.includes(sub.key)} onClick={() => setSubjects((cur) => (cur.includes(sub.key) ? cur.filter((x) => x !== sub.key) : [...cur, sub.key]))}>
                  {zh ? sub.zh : sub.en}
                </button>
              ))}
            </div>
            {subjects.length > 1 && (
              <Segmented<'all' | 'any'>
                className="mt-3"
                label={c('要求方式', 'Requirement type')}
                value={all ? 'all' : 'any'}
                onChange={(v) => setAll(v === 'all')}
                options={[
                  { value: 'all', label: c('须全部选考', 'All required') },
                  { value: 'any', label: c('选考其一即可', 'Any one') },
                ]}
              />
            )}
          </div>
        </>
      )}
      <button type="submit" className="btn btn-primary" disabled={!university.trim() || plan.slots.length >= MAX_SLOTS || plan.has(match ? match.组名 : key)}>
        <Plus className="h-4 w-4" />{plan.has(match ? match.组名 : key) ? c('已在志愿表', 'Already in plan') : c('加入志愿表', 'Add to plan')}
      </button>
    </form>
  )
}
