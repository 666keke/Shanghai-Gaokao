// Diagnosis for a 本科普通批 plan: tier mix, ordering, subject eligibility and row-level hints.
import { assess, basisNote, fmt, groupMajors, groupYearInfo, meetsRequirement, requirementLabel, tierFromMargin, yearHasRequirements, type AdmissionRecord, type Assessment, type Details, type Tier } from './admission'
import type { PlanSlot } from '../contexts/PlanContext'

export type Level = 'error' | 'warn' | 'tip'

export interface SlotInfo {
  record: AdmissionRecord | null
  /** Past cutoff rank (estimated for a “580+” group), or the reference rank of a custom group. */
  refRank: number | null
  /** How the tier was reached, when the group has data and a rank is entered. */
  assessment: Assessment | null
  custom: boolean
  tier: Tier | null
  margin: number | null
  plan: number | null
  req: string | null
  /** true / false when the user's three subjects are known; null otherwise. */
  reqOk: boolean | null
  availableMajors: string[]
  majorsCandidate: boolean
  /** Set when the major list is an earlier year's (that year's catalogue is not collected yet). */
  majorsReferenceYear: number | null
  flags: { level: Level; text: string }[]
}

export interface Issue {
  key: string
  level: Level
  title: string
  detail: string
  /** 1-based slot numbers the issue refers to. */
  slots?: number[]
  action?: { kind: 'sort' } | { kind: 'link'; href: string; label: string }
}

export interface Diagnosis {
  info: Record<string, SlotInfo>
  issues: Issue[]
  counts: Record<Tier | 'none', number>
  filled: number
  /** Slot ids that break the 冲 → 稳 → 保 order. */
  outOfOrder: string[]
}

const LEVEL_ORDER: Record<Level, number> = { error: 0, warn: 1, tip: 2 }
// 冲 (reach, incl. below cutoff) → 稳 (moderate) → 保 (safe).
const BUCKET: Partial<Record<Tier, 0 | 1 | 2>> = { notAdmitted: 0, risky: 0, moderate: 1, safe: 2 }

/**
 * Ladder bucket of a slot. A 待核实 group whose best case is 冲刺 can only be 冲刺 or 未达线, so it is
 * a reach either way; other 待核实 groups have no known bucket.
 */
function bucketOf(i: SlotInfo): 0 | 1 | 2 | undefined {
  if (i.tier === 'possiblySafe') return i.assessment?.best === 'risky' ? 0 : undefined
  return i.tier ? BUCKET[i.tier] : undefined
}

export function diagnosePlan({
  slots, rank, year, latestYear, records, history, details, subjects, zh,
}: {
  slots: PlanSlot[]
  rank: number | null
  year: number
  latestYear: number
  records: Map<string, AdmissionRecord>
  /** Every year's records per group, to estimate “580+” cutoffs. */
  history?: ReadonlyMap<string, AdmissionRecord[]>
  details: Details | null
  subjects: string[]
  zh: boolean
}): Diagnosis {
  const c = (a: string, b: string) => (zh ? a : b)
  const subjectsKnown = subjects.length === 3 && yearHasRequirements(details, year)
  const counts: Record<Tier | 'none', number> = { possiblySafe: 0, safe: 0, moderate: 0, risky: 0, notAdmitted: 0, none: 0 }
  const info: Record<string, SlotInfo> = {}
  const issues: Issue[] = []

  // Per-slot facts.
  slots.forEach((slot) => {
    const custom = slot.custom
    const record = custom ? null : records.get(slot.group) ?? null
    const assessment = rank && record ? assess(record, rank, history?.get(slot.group)) : null
    const refRank = assessment?.rank ?? record?.最低排名 ?? custom?.rank ?? null
    const tier = assessment ? assessment.tier : rank && custom?.rank ? tierFromMargin(custom.rank - rank) : null
    const margin = assessment ? assessment.margin : refRank && rank ? refRank - rank : null
    const note = assessment ? basisNote(assessment, zh) : null
    const y = custom ? { plan: null, req: custom.req || null, reconstructed: false } : groupYearInfo(details, slot.group, year)
    const req = y.req && y.req !== '不限科目' ? y.req : null
    // A custom group's requirement is the user's own entry, so it can be checked even without year data.
    const reqOk = req && (custom ? subjects.length === 3 : subjectsKnown) ? meetsRequirement(req, subjects) : null
    const { majors, candidate, fromYear } = custom ? { majors: [] as string[], candidate: false, fromYear: year } : groupMajors(details, slot.group, year, latestYear)
    const flags: SlotInfo['flags'] = []

    if (custom) {
      flags.push({ level: 'tip', text: custom.rank ? c('自定义专业组：参考位次与选科要求为手动填写，请以当年招生目录为准', 'Custom group: rank and requirement were entered by hand; check the catalogue') : c('自定义专业组：未填参考位次，无法判断冲稳保', 'Custom group: add a reference rank to place it on the ladder') })
    } else if (!record) {
      flags.push({ level: 'warn', text: c(`${year} 年无投档记录，可能停招、改组或改名`, `No ${year} record — the group may have changed`) })
    }
    if (reqOk === false) flags.push({ level: 'error', text: c(`选科不符：要求 ${requirementLabel(req!, true)}`, `Subjects don't qualify: requires ${requirementLabel(req!, false)}`) })
    if (tier === 'notAdmitted' && margin !== null) {
      flags.push({
        level: 'warn',
        text: custom ? c(`参考位次比你靠前 ${fmt(-margin)} 名`, `Your reference rank is ${fmt(-margin)} places ahead of you`)
          : assessment?.basis === 'bound' ? note!
          : assessment?.basis === 'estimate' ? c(`估计最低位次比你靠前约 ${fmt(-margin)} 名（${note}）`, `Estimated cutoff is about ${fmt(-margin)} places ahead of you (${note})`)
          : c(`往年最低位次比你靠前 ${fmt(-margin)} 名`, `Past cutoff is ${fmt(-margin)} places ahead of you`),
      })
    } else if (note) {
      flags.push({ level: 'tip', text: note })
    }
    if (!slot.adjust) flags.push({ level: 'warn', text: c('不服从调剂：所填专业录满时有退档风险', 'No adjustment: risk of rejection if your majors fill up') })
    if (y.plan !== null && y.plan <= 2) flags.push({ level: 'tip', text: c(`计划仅 ${y.plan} 人，位次波动可能较大`, `Only ${y.plan} seats; cutoffs swing more`) })

    counts[tier ?? 'none'] += 1
    info[slot.id] = { record, refRank, assessment, custom: !!custom, tier, margin, plan: y.plan, req, reqOk, availableMajors: majors, majorsCandidate: candidate, majorsReferenceYear: fromYear !== year ? fromYear : null, flags }
  })

  const filled = slots.length
  const outOfOrder: string[] = []
  if (!filled) return { info, issues, counts, filled, outOfOrder }
  const numbersWhere = (test: (s: PlanSlot, i: SlotInfo) => boolean) => slots.flatMap((s, i) => (test(s, info[s.id]) ? [i + 1] : []))
  const list = (nums: number[]) => nums.slice(0, 6).map((n) => c(`第${n}`, `#${n}`)).join(c('、', ', ')) + (nums.length > 6 ? c(' 等', ' …') : '')

  // Eligibility.
  const reqFail = numbersWhere((_, i) => i.reqOk === false)
  if (reqFail.length) {
    issues.push({ key: 'req-fail', level: 'error', slots: reqFail, title: c(`${reqFail.length} 个志愿选科不符`, `${reqFail.length} choice(s) need subjects you don't take`), detail: c(`${list(reqFail)} 志愿的限选科目与你的选科不符，不具备填报资格，投档时会被跳过。`, `${list(reqFail)}: your subjects don't meet the group's requirement, so these choices can't be filed.`) })
  }
  const reqUnknown = numbersWhere((_, i) => i.req !== null && i.reqOk === null)
  if (reqUnknown.length) {
    issues.push({ key: 'req-unknown', level: 'tip', slots: reqUnknown, title: c(`${reqUnknown.length} 个志愿有选科要求`, `${reqUnknown.length} choice(s) have subject requirements`), detail: subjects.length === 3 ? c(`${year} 年限选数据不全，请对照招生目录核对 ${list(reqUnknown)} 志愿。`, `Requirement data for ${year} is incomplete; check ${list(reqUnknown)} against the catalogue.`) : c(`选择你的 3 门选考科目后，可自动检查 ${list(reqUnknown)} 志愿是否可报。`, `Pick your three subjects to check ${list(reqUnknown)} automatically.`) })
  }

  if (!rank) {
    issues.push({ key: 'no-rank', level: 'tip', title: c('输入位次以评估冲稳保', 'Enter your rank to assess the mix'), detail: c('有了位次，才能判断每个志愿是冲刺、稳妥还是保底，以及顺序是否合理。', 'With a rank, each choice can be classed as reach, moderate or safe, and the order checked.') })
  } else {
    const below = counts.notAdmitted
    const reachOnly = slots.filter((s) => info[s.id].tier === 'possiblySafe' && bucketOf(info[s.id]) === 0).length
    const risky = counts.risky + below + reachOnly
    const safe = counts.safe
    const known = filled - counts.none - counts.possiblySafe + reachOnly

    // Too radical: nothing to fall back on.
    if (known >= 3 && safe === 0) {
      issues.push({ key: 'no-safety', level: 'error', title: c('缺少保底志愿，滑档风险高', 'No safety choices — high risk of not being filed'), detail: c('当前没有位次差大于 1,000 的安全志愿。前面的志愿都未投档时，将在本批次落空。建议在最后放 3–5 个安全组。', 'There is no choice with a margin above 1,000. If every earlier choice misses, you leave the batch unplaced. Add 3–5 safe groups at the end.'), action: { kind: 'link', href: `/lookup?ranking=${rank}&year=${year}&filter=safe`, label: c('查找安全组', 'Find safe groups') } })
    } else if (known >= 4 && risky / known > 0.6) {
      issues.push({ key: 'radical', level: 'warn', title: c(`志愿偏激进：${Math.round((risky / known) * 100)}% 为冲刺或未达线`, `Plan leans radical: ${Math.round((risky / known) * 100)}% reach or below cutoff`), detail: c('冲刺志愿可以多填，但稳妥和保底组太少时，整体录取把握不足。常见做法是冲刺、稳妥、保底大致各占三分之一。', 'Reaching is fine, but with few moderate and safe groups the overall chance drops. A common split is roughly a third each.'), action: { kind: 'link', href: `/lookup?ranking=${rank}&year=${year}&filter=moderate`, label: c('查找稳妥组', 'Find moderate groups') } })
    }

    // Too conservative: every choice is far below the user's level.
    if (known >= 4 && risky + counts.moderate === 0) {
      const minMargin = Math.min(...slots.map((s) => info[s.id].margin ?? Infinity))
      issues.push({ key: 'conservative', level: 'warn', title: c('志愿偏保守：没有冲刺或稳妥志愿', 'Plan leans conservative: no reach or moderate choices'), detail: c(`所有志愿的位次差都在 ${fmt(minMargin)} 名以上，可能浪费位次。可以在前面加入位次差 0–1,000 的专业组试一试。`, `Every choice has a margin of at least ${fmt(minMargin)}. Consider adding groups with a 0–1,000 margin at the top.`), action: { kind: 'link', href: `/lookup?ranking=${rank}&year=${year}&filter=risky`, label: c('查找冲刺组', 'Find reach groups') } })
    }

    if (below > 0) {
      const nums = numbersWhere((_, i) => i.tier === 'notAdmitted')
      issues.push({ key: 'below', level: 'warn', slots: nums, title: c(`${below} 个志愿未达往年最低位次`, `${below} choice(s) below the past cutoff`), detail: c(`${list(nums)} 志愿的往年最低位次（或自定义参考位次）比你靠前，投档机会较小。保留冲刺可以，但建议放在最前面。`, `${list(nums)}: past cutoffs are ahead of your rank. Keep them as reaches if you like, but put them first.`) })
    }

    // 冲 → 稳 → 保: once a safer bucket appears, a riskier choice after it is out of order.
    const bucketName = (b: 0 | 1 | 2) => [c('冲刺', 'reach'), c('稳妥', 'moderate'), c('保底', 'safe')][b]
    const violations: { at: number; after: number; bucket: 0 | 1 | 2; prev: 0 | 1 | 2 }[] = []
    let highest: 0 | 1 | 2 | -1 = -1
    let highestAt = -1
    slots.forEach((slot, i) => {
      const bucket = bucketOf(info[slot.id])
      if (bucket === undefined) return
      if (highest !== -1 && bucket < highest) {
        violations.push({ at: i + 1, after: highestAt + 1, bucket, prev: highest })
        outOfOrder.push(slot.id)
        info[slot.id].flags.push({ level: 'warn', text: c(`${bucketName(bucket)}志愿排在第 ${highestAt + 1} 志愿（${bucketName(highest)}）之后，不符合冲稳保顺序`, `A ${bucketName(bucket)} choice after #${highestAt + 1} (${bucketName(highest)}) — breaks reach → moderate → safe`) })
      } else if (bucket > highest) {
        highest = bucket
        highestAt = i
      }
    })
    if (violations.length) {
      const v = violations[0]
      issues.push({
        key: 'order',
        level: 'warn',
        slots: violations.map((x) => x.at),
        title: c(`${violations.length} 个志愿不符合冲稳保顺序`, `${violations.length} choice(s) break the reach → moderate → safe order`),
        detail: c(
          `平行志愿按顺序检索，一般按“冲刺 → 稳妥 → 保底”排列。第 ${v.at} 志愿（${bucketName(v.bucket)}）排在第 ${v.after} 志愿（${bucketName(v.prev)}）之后：第 ${v.after} 志愿一旦投档，第 ${v.at} 志愿就不会再被检索。如果确实更想去前者，可以保留。`,
          `Choices are searched in order, usually reach → moderate → safe. #${v.at} (${bucketName(v.bucket)}) comes after #${v.after} (${bucketName(v.prev)}): once #${v.after} files, #${v.at} is never tried. Keep it only if you truly prefer #${v.after}.`,
        ),
        action: { kind: 'sort' },
      })
    }
  }

  const noAdjust = numbersWhere((s) => !s.adjust)
  if (noAdjust.length) {
    issues.push({ key: 'adjust', level: 'warn', slots: noAdjust, title: c(`${noAdjust.length} 个志愿不服从调剂`, `${noAdjust.length} choice(s) refuse adjustment`), detail: c(`${list(noAdjust)} 志愿进档后若所填专业录满，可能被退档，且本轮不再检索后续志愿。`, `${list(noAdjust)}: if your majors fill up after filing you may be rejected, and later choices are not tried.`) })
  }
  const missing = numbersWhere((_, i) => !i.record && !i.custom)
  if (missing.length) {
    issues.push({ key: 'missing', level: 'warn', slots: missing, title: c(`${missing.length} 个志愿无 ${year} 年记录`, `${missing.length} choice(s) have no ${year} record`), detail: c(`${list(missing)} 志愿可能已停招、拆分或改名，请对照当年招生目录确认。`, `${list(missing)} may have been discontinued or renamed; check this year's catalogue.`) })
  }
  const noMajors = numbersWhere((s) => s.majors.length === 0)
  if (noMajors.length) {
    issues.push({ key: 'majors', level: 'tip', slots: noMajors, title: c(`${noMajors.length} 个志愿未填专业`, `${noMajors.length} choice(s) have no majors`), detail: c('每个院校专业组可填 4 个专业志愿，按意愿排序。点击志愿行可从组内专业中选择。', 'Each group takes up to 4 majors in order of preference. Tap a row to choose from its majors.') })
  }
  if (filled < 12) {
    issues.push({ key: 'few', level: 'tip', title: c(`只填了 ${filled} 个志愿`, `Only ${filled} of 24 choices used`), detail: c('多填志愿不会影响前面志愿的投档，只会增加录取机会。建议尽量用满 24 个。', 'Extra choices never hurt earlier ones; they only add chances. Use as many of the 24 as you can.') })
  }
  if (year !== latestYear) {
    issues.push({ key: 'year', level: 'tip', title: c(`正在按 ${year} 年数据评估`, `Assessed with ${year} data`), detail: c(`最近一年是 ${latestYear} 年，招生计划和组内专业逐年变化，建议切换到最近年份核对。`, `${latestYear} is the latest year; plans and majors change, so check against it.`) })
  }

  issues.sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level])
  return { info, issues, counts, filled, outOfOrder }
}

/**
 * Order used by “按冲稳保排序”: most selective cutoff first, groups without a rank last. A 待核实
 * group (580+, no recent exact rank) is at least as selective as the 580 line and usually far more,
 * so it leads.
 */
export function sortByMargin(slots: PlanSlot[], info: Record<string, SlotInfo>) {
  const key = (id: string) => (info[id]?.tier === 'possiblySafe' ? 0 : info[id]?.refRank ?? Infinity)
  return [...slots].sort((a, b) => key(a.id) - key(b.id))
}
