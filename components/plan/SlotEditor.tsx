'use client'

import { useRef, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowDown, ArrowUp, Check, CircleSlash, Info, Plus, ShieldCheck, X } from 'lucide-react'
import { keepToasts } from '../../lib/utils'
import { useCopy } from '../../contexts/LanguageContext'
import { MAX_MAJORS, usePlan, type PlanSlot } from '../../contexts/PlanContext'
import { basisNote, fmt, is580OrAbove, rankLabel, requirementLabel } from '../../lib/admission'
import type { SlotInfo } from '../../lib/plan'
import Segmented from '../ui/Segmented'
import TierBadge from '../ui/TierBadge'
import UniLogo from '../ui/UniLogo'

/** "复旦大学(01)" → ["复旦大学", "01"]. */
function splitGroup(group: string): [string, string] {
  const m = group.match(/^(.*)\(([^()]*)\)$/)
  return m ? [m[1], m[2]] : [group, '']
}

/**
 * Edit one 院校专业组志愿 the way the official form lays it out: four numbered 专业志愿 slots,
 * filled from the group's majors (a tray below), then 愿否专业调剂 and the group code.
 */
export default function SlotEditor({ slot: current, index, info, onClose }: { slot: PlanSlot | null; index: number; info: SlotInfo | undefined; onClose: () => void }) {
  const { zh, c } = useCopy()
  const plan = usePlan()
  const reduced = useReducedMotion()
  const [custom, setCustom] = useState('')
  const [typing, setTyping] = useState(false)
  // Keep rendering the last slot while the sheet animates closed.
  const last = useRef<PlanSlot | null>(null)
  if (current) last.current = current
  const slot = current ?? last.current
  const open = !!current
  const majors = slot?.majors ?? []
  const full = majors.length >= MAX_MAJORS
  const pool = info?.availableMajors ?? []
  const showTyping = typing || pool.length === 0

  const setMajors = (next: string[]) => slot && plan.update(slot.id, { majors: next })
  const addMajor = (name: string) => {
    const value = name.trim()
    if (!slot || !value || majors.includes(value) || full) return
    setMajors([...majors, value])
  }
  const toggleMajor = (name: string) => (majors.includes(name) ? setMajors(majors.filter((x) => x !== name)) : addMajor(name))
  const moveMajor = (i: number, delta: number) => {
    const j = i + delta
    if (j < 0 || j >= majors.length) return
    const next = [...majors]
    ;[next[i], next[j]] = [next[j], next[i]]
    setMajors(next)
  }

  const [university, groupNo] = slot ? splitGroup(slot.group) : ['', '']
  const travel = { duration: reduced ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] as const }

  return (
    <Dialog.Root open={open} onOpenChange={(v) => { if (!v) { setCustom(''); setTyping(false); onClose() } }}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content onInteractOutside={keepToasts} className="sheet" aria-describedby={undefined}>
          {slot && (
            <>
              <div className="sheet-grip" aria-hidden="true" />
              <div className="sheet-head editor-head">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="slot-no num" data-tier={info?.tier ?? undefined} aria-label={c(`第 ${index + 1} 志愿`, `Choice ${index + 1}`)}>{String(index + 1).padStart(2, '0')}</span>
                  <UniLogo name={university} size={36} />
                  <div className="min-w-0">
                    <Dialog.Title className="truncate">
                      {university}{groupNo && <span className="font-medium text-ink-3"> {groupNo}{/^\d+$/.test(groupNo) ? c('组', '') : ''}</span>}
                    </Dialog.Title>
                    <p className="editor-meta">
                      {info?.tier && <TierBadge tier={info.tier} basis={info.assessment?.basis} note={info.assessment ? basisNote(info.assessment, zh) : null} />}
                      {info?.refRank != null && <span>{info.custom ? c('参考位次', 'Ref. rank') : c('往年位次', 'Past rank')} <b className="num">{info.assessment ? rankLabel(info.assessment) : `${info.record && is580OrAbove(info.record.投档线) ? '≤' : ''}${fmt(info.refRank)}`}</b></span>}
                      {info?.plan != null && <span>{c(`计划 ${info.plan} 人`, `${info.plan} seats`)}</span>}
                      {info?.req && (
                        <span className={info.reqOk === false ? 'is-bad' : ''}>
                          {c('限选', 'Requires')} {requirementLabel(info.req, zh)}{info.reqOk === true && <Check className="ml-0.5 inline h-3 w-3" />}
                        </span>
                      )}
                    </p>
                  </div>
                </div>
                <Dialog.Close className="icon-btn" aria-label={c('关闭', 'Close')}><X className="h-5 w-5" /></Dialog.Close>
              </div>

              <div className="sheet-body editor-body">
                {/* 1 · 专业志愿: four numbered slots, as on the official form. */}
                <section className="editor-section">
                  <h3 className="editor-label">{c('专业志愿', 'Majors')}<span>{c(`已填 ${majors.length} / ${MAX_MAJORS} · 按意愿从高到低`, `${majors.length} of ${MAX_MAJORS} · most wanted first`)}</span></h3>
                  <ol className="major-slots">
                    {Array.from({ length: MAX_MAJORS }, (_, i) => {
                      const m = majors[i]
                      if (!m) {
                        return (
                          <li key={`empty-${i}`} className="major-slot is-empty">
                            <span className="major-no">{i + 1}</span>
                            <span className="major-name">{i === majors.length ? (pool.length ? c('从下方组内专业中点选', 'Pick from the majors below') : c('在下方输入专业名称', 'Type a major below')) : ''}</span>
                          </li>
                        )
                      }
                      return (
                        <motion.li key={m} layout="position" transition={travel} className="major-slot">
                          <span className="major-no">{i + 1}</span>
                          <span className="major-name">{m}</span>
                          <span className="major-actions">
                            <button type="button" className="icon-btn" disabled={i === 0} onClick={() => moveMajor(i, -1)} aria-label={c(`上移 ${m}`, `Move ${m} up`)}><ArrowUp /></button>
                            <button type="button" className="icon-btn" disabled={i === majors.length - 1} onClick={() => moveMajor(i, 1)} aria-label={c(`下移 ${m}`, `Move ${m} down`)}><ArrowDown /></button>
                            <button type="button" className="icon-btn" onClick={() => setMajors(majors.filter((x) => x !== m))} aria-label={`${c('移除', 'Remove')} ${m}`}><X /></button>
                          </span>
                        </motion.li>
                      )
                    })}
                  </ol>

                  {/* The tray the slots are filled from. */}
                  <div className="major-tray">
                    {pool.length > 0 && (
                      <>
                        <p className="major-tray-label">
                          {c(`组内专业 · ${pool.length} 个`, `Majors in this group · ${pool.length}`)}
                          {info?.majorsCandidate && <span className="tag">{c('候选清单', 'Candidate list')}</span>}
                          {info?.majorsReferenceYear && <span className="tag">{c(`${info.majorsReferenceYear} 年专业，仅供参考`, `${info.majorsReferenceYear} list, for reference`)}</span>}
                          {full && <span className="ml-auto">{c('已填满 4 个，点已选专业可取消', 'All 4 filled; tap one to remove')}</span>}
                        </p>
                        <div className="major-pool">
                          {pool.map((m) => {
                            const at = majors.indexOf(m)
                            return (
                              <button key={m} type="button" className="pool-chip" aria-pressed={at >= 0} disabled={at < 0 && full} onClick={() => toggleMajor(m)}>
                                {at >= 0 && <span className="pool-no">{at + 1}</span>}
                                {m}
                              </button>
                            )
                          })}
                        </div>
                      </>
                    )}
                    {showTyping ? (
                      <form className="major-type" onSubmit={(e) => { e.preventDefault(); addMajor(custom); setCustom('') }}>
                        <label className="field">
                          <span className="sr-only">{c('手动输入专业', 'Type a major')}</span>
                          <input autoFocus={typing} value={custom} onChange={(e) => setCustom(e.target.value.slice(0, 30))} placeholder={pool.length ? c('不在列表中的专业名称', 'A major not listed above') : c('输入专业名称', 'Major name')} disabled={full} />
                        </label>
                        <button type="submit" className="btn btn-outline btn-sm" disabled={full || !custom.trim()}><Plus className="h-4 w-4" />{c('填入', 'Add')}</button>
                      </form>
                    ) : (
                      <button type="button" className="text-link major-type-toggle" disabled={full} onClick={() => setTyping(true)}>
                        <Plus className="h-3.5 w-3.5" />{c('列表里没有？手动输入', 'Not listed? Type it')}
                      </button>
                    )}
                  </div>
                </section>

                {/* 2 · 愿否专业调剂 */}
                <section className="editor-section">
                  <h3 className="editor-label">{c('愿否专业调剂', 'Accept adjustment')}<span>{c('组内调剂', 'within this group')}</span></h3>
                  <Segmented<'yes' | 'no'>
                    block
                    label={c('愿否专业调剂', 'Accept adjustment')}
                    value={slot.adjust ? 'yes' : 'no'}
                    onChange={(v) => plan.update(slot.id, { adjust: v === 'yes' })}
                    options={[
                      { value: 'yes', label: <span className="seg-label"><span className="seg-icon"><ShieldCheck /></span>{c('服从调剂', 'Accept')}</span> },
                      { value: 'no', label: <span className="seg-label"><span className="seg-icon"><CircleSlash /></span>{c('不服从', 'Decline')}</span> },
                    ]}
                  />
                  <p className={`editor-note ${slot.adjust ? '' : 'is-warn'}`}>
                    <Info className="h-3.5 w-3.5 shrink-0" />
                    {slot.adjust
                      ? c('所填专业录满时，高校可在本组内其他专业中安排，仍须符合录取条件。', 'If your majors fill up, the university may place you in another major in this group.')
                      : c('所填专业都录满时可能被退档，且本轮不再检索后面的志愿。', 'If all your majors fill up you may be rejected, and later choices are not tried.')}
                  </p>
                </section>

                {slot.custom && (
                  <section className="editor-section">
                    <h3 className="editor-label">{c('自定义信息', 'Custom details')}<span>{c('以当年招生目录为准', 'per the official catalogue')}</span></h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="field">
                        <span className="shrink-0 text-[13px] text-ink-3">{c('参考位次', 'Ref. rank')}</span>
                        <input inputMode="numeric" className="num" value={slot.custom.rank ?? ''} placeholder="—" onChange={(e) => { const v = e.target.value.replace(/[^\d]/g, '').slice(0, 7); plan.update(slot.id, { custom: { ...slot.custom!, rank: v ? Number(v) : null } }) }} />
                      </label>
                      <label className="field">
                        <span className="shrink-0 text-[13px] text-ink-3">{c('选科要求', 'Requires')}</span>
                        <input value={slot.custom.req} placeholder={c('不限，或如 物理和化学', 'none, or e.g. 物理和化学')} onChange={(e) => plan.update(slot.id, { custom: { ...slot.custom!, req: e.target.value.replace(/\s/g, '').slice(0, 40) } })} />
                      </label>
                    </div>
                    <p className="editor-note"><Info className="h-3.5 w-3.5 shrink-0" />{c('多门须全部选考用“和”，选考其一用“或”。', 'Join with 和 for all required, 或 for any one.')}</p>
                  </section>
                )}

                {/* 3 · 院校专业组代码 */}
                <section className="editor-section editor-row">
                  <div className="min-w-0">
                    <h3 className="editor-label mb-0">{c('院校专业组代码', 'Group code')}</h3>
                    <p className="editor-note mt-1">{c('选填，按当年《招生专业目录》', 'Optional, from this year’s catalogue')}</p>
                  </div>
                  <label className="field editor-code">
                    <span className="sr-only">{c('院校专业组代码', 'Group code')}</span>
                    <input value={slot.code} inputMode="numeric" onChange={(e) => plan.update(slot.id, { code: e.target.value.replace(/[^\dA-Za-z]/g, '').slice(0, 16) })} placeholder={c('如 1234501', 'e.g. 1234501')} className="num" />
                  </label>
                </section>
              </div>

              <div className="sheet-foot">
                <span className="hint inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5" />{c('修改已自动保存', 'Saved automatically')}</span>
                <Dialog.Close className="btn btn-primary min-w-[112px]">{c('完成', 'Done')}</Dialog.Close>
              </div>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
