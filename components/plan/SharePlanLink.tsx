'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Button from '../ui/Button'
import { TextField } from '../ui/Fields'
import Sheet, { SheetDescription, SheetDone, SheetHead, SheetTitle } from '../ui/Sheet'
import LabelledSwitch from '../ui/LabelledSwitch'
import { Check, Copy, Link2, Lock, Share2 } from 'lucide-react'
import { useCopy } from '../../contexts/LanguageContext'
import { useLookup } from '../../contexts/LookupContext'
import type { PlanSlot } from '../../contexts/PlanContext'
import { buildShareDict, encodePlan } from '../../lib/planShare'
import { useAdmissionData, useDetails, useResolvedYear } from '../../lib/data'
import { fmt, parseRank, subjectLabel } from '../../lib/admission'

/** Build a link that carries the whole plan, so anyone can open it without an account or server. */
export default function SharePlanLink({ slots }: { slots: PlanSlot[] }) {
  const { zh, c } = useCopy()
  const { userRanking, selectedYear: chosen, subjects } = useLookup()
  const selectedYear = useResolvedYear(chosen)
  const [open, setOpen] = useState(false)
  const [withQuery, setWithQuery] = useState(true)
  const [url, setUrl] = useState('')
  const [copied, setCopied] = useState(false)
  const [canShare, setCanShare] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const rank = parseRank(userRanking)
  const { records } = useAdmissionData()
  const details = useDetails()
  const dict = useMemo(() => (records.length && details ? buildShareDict(records, details) : null), [records, details])

  useEffect(() => setCanShare(typeof navigator !== 'undefined' && typeof navigator.share === 'function'), [])

  useEffect(() => {
    if (!open || !dict) return
    setCopied(false)
    const token = encodePlan(slots, withQuery && rank ? { rank: userRanking, year: selectedYear, subjects } : undefined, dict)
    setUrl(`${window.location.origin}${window.location.pathname}#p=${token}`)
  }, [open, withQuery, slots, rank, userRanking, selectedYear, subjects, dict])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      field.current?.select()
      document.execCommand('copy')
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }

  const share = async () => {
    try {
      await navigator.share({ title: c('我的志愿表', 'My application plan'), text: c(`${slots.length} 个院校专业组志愿`, `${slots.length} group choices`), url })
    } catch {
      /* cancelled */
    }
  }

  return (
    <>
      <Button icon={<Link2 />} aria-label={c('分享链接', 'Share link')} onClick={() => setOpen(true)} className="max-sm:w-10 max-sm:gap-0! max-sm:px-0!"><span className="max-sm:hidden">{c('分享链接', 'Share link')}</span></Button>
      <Sheet open={open} onOpenChange={setOpen}>
          <SheetHead><SheetTitle>{c('分享志愿表', 'Share plan')}</SheetTitle></SheetHead>
          <div className="sheet-body flex flex-col gap-4 pt-1!">
            <SheetDescription className="m-0! max-w-none!">
              {c(`对方打开链接即可查看这 ${slots.length} 个志愿和风险诊断，也可以导入到自己的志愿表。`, `Anyone with the link can view these ${slots.length} choices with the risk check, and import them into their own plan.`)}
            </SheetDescription>

            <div className="share-option shrink-0">
              <span className="min-w-0">
                <b>{c('附带我的位次和选科', 'Include my rank and subjects')}</b>
                <small>
                  {rank
                    ? `${c('位次', 'Rank')} ${fmt(rank)} · ${selectedYear}${subjects.length ? ` · ${subjects.map((s) => subjectLabel(s, zh)).join('/')}` : ''}`
                    : c('未填写位次，对方将按自己的位次评估', 'No rank entered; viewers will use their own')}
                </small>
              </span>
              <LabelledSwitch label={c('附带我的位次和选科', 'Include my rank and subjects')} checked={withQuery && !!rank} disabled={!rank} onChange={setWithQuery} />
            </div>

            <div className="share-url shrink-0">
              <TextField ref={field} readOnly clearable={false} start={<Link2 />} aria-label={c('分享链接', 'Share link')} value={url} onFocus={(e) => e.currentTarget.select()} className="min-w-0! w-full shrink!" inputClassName="text-[13px] text-ellipsis" />
              <Button variant="primary" size="lg" icon={copied ? <Check /> : <Copy />} onClick={copy} disabled={!url}>{copied ? c('已复制', 'Copied') : c('复制', 'Copy')}</Button>
            </div>

            <p className="hint flex max-w-none! gap-2 [text-wrap:pretty]!">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {c('志愿内容全部保存在链接里，不会上传到任何服务器；拿到链接的人都能看到其中的内容。', 'The plan lives entirely in the link and is never uploaded; anyone with the link can read it.')}
            </p>
          </div>
          <div className="sheet-foot">
            {canShare ? <button type="button" className="btn-ghost" onClick={share} disabled={!url}><Share2 className="h-4 w-4" />{c('系统分享', 'Share via…')}</button> : <span />}
            <SheetDone>{c('完成', 'Done')}</SheetDone>
          </div>
      </Sheet>
    </>
  )
}
