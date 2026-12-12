'use client'

import { useRef, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { ArrowDown, ArrowUp, Info, Plus, X } from 'lucide-react'
import { useCopy } from '../../contexts/LanguageContext'
import { MAX_MAJORS, usePlan, type PlanSlot } from '../../contexts/PlanContext'
import type { SlotInfo } from '../../lib/plan'

/** Edit one 院校专业组志愿: its four 专业志愿, 愿否专业调剂 and the group code. */
export default function SlotEditor({ slot: current, index, info, onClose }: { slot: PlanSlot | null; index: number; info: SlotInfo | undefined; onClose: () => void }) {
  const { c } = useCopy()
  const plan = usePlan()
  const [custom, setCustom] = useState('')
  // Keep rendering the last slot while the sheet animates closed.
  const last = useRef<PlanSlot | null>(null)
  if (current) last.current = current
  const slot = current ?? last.current
  const open = !!current
  const majors = slot?.majors ?? []
  const full = majors.length >= MAX_MAJORS

  const setMajors = (next: string[]) => slot && plan.update(slot.id, { majors: next })
  const addMajor = (name: string) => {
    const value = name.trim()
    if (!slot || !value || majors.includes(value) || full) return
    setMajors([...majors, value])
  }
  const moveMajor = (i: number, delta: number) => {
    const j = i + delta
    if (j < 0 || j >= majors.length) return
    const next = [...majors]
    ;[next[i], next[j]] = [next[j], next[i]]
    setMajors(next)
  }

  return (
    <Dialog.Root open={open} onOpenChange={(v) => { if (!v) { setCustom(''); onClose() } }}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="sheet" aria-describedby={undefined}>
          {slot && (
            <>
              <div className="sheet-grip" aria-hidden="true" />
              <div className="sheet-head">
                <div className="min-w-0">
                  <p className="eyebrow">{c(`第 ${index + 1} 志愿`, `Choice ${index + 1}`)}</p>
                  <Dialog.Title className="truncate">{slot.group}</Dialog.Title>
                </div>
                <Dialog.Close className="icon-btn" aria-label={c('关闭', 'Close')}><X className="h-5 w-5" /></Dialog.Close>
              </div>
              <div className="sheet-body grid gap-6">
                <section>
                  <h3 className="editor-label">{c('专业志愿', 'Majors')}<span>{majors.length} / {MAX_MAJORS} · {c('按意愿排序', 'in order of preference')}</span></h3>
                  {majors.length ? (
                    <ol className="major-order">
                      {majors.map((m, i) => (
                        <li key={m}>
                          <span className="major-no">{i + 1}</span>
                          <span className="min-w-0 flex-1 truncate">{m}</span>
                          <button type="button" className="icon-btn h-8 w-8" disabled={i === 0} onClick={() => moveMajor(i, -1)} aria-label={c('上移', 'Move up')}><ArrowUp className="h-4 w-4" /></button>
                          <button type="button" className="icon-btn h-8 w-8" disabled={i === majors.length - 1} onClick={() => moveMajor(i, 1)} aria-label={c('下移', 'Move down')}><ArrowDown className="h-4 w-4" /></button>
                          <button type="button" className="icon-btn h-8 w-8" onClick={() => setMajors(majors.filter((x) => x !== m))} aria-label={`${c('移除', 'Remove')} ${m}`}><X className="h-4 w-4" /></button>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="hint">{c('还没有选择专业。从下方组内专业中点选，最多 4 个。', 'No majors yet. Pick up to four from the group below.')}</p>
                  )}

                  {info && info.availableMajors.length > 0 && (
                    <>
                      <p className="hint mt-4 mb-2">
                        {c('组内专业', 'Majors in this group')}
                        {info.majorsCandidate && <span className="tag ml-2">{c('候选清单', 'Candidate list')}</span>}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {info.availableMajors.map((m) => {
                          const picked = majors.includes(m)
                          return (
                            <button key={m} type="button" className="chip" aria-pressed={picked} disabled={!picked && full} onClick={() => (picked ? setMajors(majors.filter((x) => x !== m)) : addMajor(m))}>
                              {picked ? <span className="num">{majors.indexOf(m) + 1}</span> : <Plus className="h-3.5 w-3.5" />}
                              {m}
                            </button>
                          )
                        })}
                      </div>
                    </>
                  )}
                  <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); addMajor(custom); setCustom('') }}>
                    <label className="field flex-1">
                      <span className="sr-only">{c('手动输入专业', 'Type a major')}</span>
                      <input value={custom} onChange={(e) => setCustom(e.target.value.slice(0, 30))} placeholder={c('手动输入专业名称', 'Type a major name')} disabled={full} />
                    </label>
                    <button type="submit" className="btn btn-outline" disabled={full || !custom.trim()}><Plus className="h-4 w-4" />{c('添加', 'Add')}</button>
                  </form>
                </section>

                <section>
                  <h3 className="editor-label">{c('愿否专业调剂', 'Accept adjustment')}</h3>
                  <div className="seg seg-block" role="radiogroup" aria-label={c('愿否专业调剂', 'Accept adjustment')}>
                    {[true, false].map((v) => (
                      <button key={String(v)} type="button" role="radio" aria-checked={slot.adjust === v} className="seg-item" onClick={() => plan.update(slot.id, { adjust: v })}>
                        {slot.adjust === v && <span className="seg-thumb" />}
                        <span className="seg-text">{v ? c('是，服从组内调剂', 'Yes, within the group') : c('否，不服从', 'No')}</span>
                      </button>
                    ))}
                  </div>
                  <p className="hint mt-2 flex gap-1.5"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />{slot.adjust ? c('所填专业录满时，高校可在本组内其他专业中安排，仍须符合录取条件。', 'If your majors fill up, the university may place you in another major in this group.') : c('所填专业都录满时可能被退档，且本轮不再检索后面的志愿。', 'If all your majors fill up you may be rejected, and later choices are not tried.')}</p>
                </section>

                {slot.custom && (
                  <section>
                    <h3 className="editor-label">{c('自定义信息', 'Custom details')}<span>{c('以当年招生目录为准', 'per the official catalogue')}</span></h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="field">
                        <span className="sr-only">{c('参考位次', 'Reference rank')}</span>
                        <span className="shrink-0 text-[13px] text-ink-3">{c('参考位次', 'Ref. rank')}</span>
                        <input inputMode="numeric" className="num" value={slot.custom.rank ?? ''} placeholder="—" onChange={(e) => { const v = e.target.value.replace(/[^\d]/g, '').slice(0, 7); plan.update(slot.id, { custom: { ...slot.custom!, rank: v ? Number(v) : null } }) }} />
                      </label>
                      <label className="field">
                        <span className="sr-only">{c('选科要求', 'Subject requirement')}</span>
                        <span className="shrink-0 text-[13px] text-ink-3">{c('选科要求', 'Requires')}</span>
                        <input value={slot.custom.req} placeholder={c('不限，或如 物理和化学', 'none, or e.g. 物理和化学')} onChange={(e) => plan.update(slot.id, { custom: { ...slot.custom!, req: e.target.value.replace(/\s/g, '').slice(0, 40) } })} />
                      </label>
                    </div>
                    <p className="hint mt-2">{c('选科要求写法：多门须全部选考用“和”，选考其一用“或”。', 'Requirement format: join with 和 for all, 或 for any one.')}</p>
                  </section>
                )}

                <section>
                  <h3 className="editor-label">{c('院校专业组代码', 'Group code')}<span>{c('选填 · 按当年招生专业目录', 'optional · from this year’s catalogue')}</span></h3>
                  <label className="field">
                    <span className="sr-only">{c('院校专业组代码', 'Group code')}</span>
                    <input value={slot.code} inputMode="numeric" onChange={(e) => plan.update(slot.id, { code: e.target.value.replace(/[^\dA-Za-z]/g, '').slice(0, 16) })} placeholder={c('例如在招生目录中查到的代码', 'Code from the official catalogue')} className="num" />
                  </label>
                </section>
              </div>
              <div className="sheet-foot">
                <span className="hint">{c('修改会自动保存', 'Changes save automatically')}</span>
                <Dialog.Close className="btn btn-primary min-w-[112px]">{c('完成', 'Done')}</Dialog.Close>
              </div>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
