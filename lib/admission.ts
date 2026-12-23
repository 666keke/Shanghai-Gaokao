// Domain logic shared by every page: tiers, matching, subjects, search.

export interface AdmissionRecord {
  组名: string
  院校名: string
  组号: string
  投档线: string | null
  语文数学合计: number | null
  外语: number | null
  选考最高: number | null
  选考次高: number | null
  选考最低: number | null
  加分: number | null
  最低排名: number | null
  年份: number
}

export type Tier = 'possiblySafe' | 'safe' | 'moderate' | 'risky' | 'notAdmitted'
export type AdmittedTier = Exclude<Tier, 'notAdmitted'>

export const ADMITTED_TIERS: AdmittedTier[] = ['possiblySafe', 'safe', 'moderate', 'risky']
export const ALL_TIERS: Tier[] = [...ADMITTED_TIERS, 'notAdmitted']

export const TIER_COPY: Record<Tier, { zh: string; en: string; zhDesc: string; enDesc: string }> = {
  possiblySafe: { zh: '待核实', en: 'Verify', zhDesc: '580+，位次差未知', enDesc: 'Only 580+ published; margin unknown' },
  safe: { zh: '安全', en: 'Safe', zhDesc: '位次差大于 1,000 名', enDesc: 'Rank margin above 1,000' },
  moderate: { zh: '稳妥', en: 'Moderate', zhDesc: '位次差 500–1,000 名', enDesc: 'Rank margin 500–1,000' },
  risky: { zh: '冲刺', en: 'Reach', zhDesc: '位次差 0–500 名', enDesc: 'Rank margin 0–500' },
  notAdmitted: { zh: '未达线', en: 'Below', zhDesc: '你的位次低于往年最低投档位次', enDesc: 'Your rank is behind the past cutoff' },
}

export function is580OrAbove(score: string | null | undefined): boolean {
  if (typeof score !== 'string') return false
  const normalized = score.replace(/\s/g, '')
  return normalized === '580' || /^580(?:分)?(?:及)?以上$/.test(normalized)
}

export function displayScore(score: string | null | undefined): string {
  if (!score) return '—'
  return is580OrAbove(score) ? '580+' : score
}

// One formatter for every figure: making a new one per call is most of the cost of drawing a long list.
const GROUPED = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })

export function fmt(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return GROUPED.format(Math.round(value))
}

export function parseRank(value: string): number | null {
  if (!/^[1-9]\d*$/.test(value.trim())) return null
  const n = Number(value)
  return Number.isSafeInteger(n) ? n : null
}

/* -------------------------------------------------------------------------- */
/* Assessing a group against the user's rank                                    */
/* -------------------------------------------------------------------------- */

// A “580分及以上” cutoff hides the real score; the rank published with it is the 580-point rank, so
// the real cutoff rank is at most that. The same group's exact rank in a nearby year estimates it:
// backtested on groups with known ranks, the nearest year is off by a median 10% one year away,
// 15% two years away and 20% three years away (over 30% beyond), so estimates stop at 3 years.
const ESTIMATE_MAX_GAP = 3

/** How the margin was reached: a published rank, an estimate for a 580+ group, or only the 580-line bound. */
export type Basis = 'exact' | 'estimate' | 'bound'

export interface Assessment {
  tier: Tier
  /** Cutoff rank the margin is measured from: the published rank, the estimate, or the 580-line bound. */
  rank: number
  margin: number
  basis: Basis
  /** 580+ groups: that year's 580-point rank; the real cutoff rank is no larger. */
  cap: number | null
  /** basis 'estimate': the year(s) whose exact rank the estimate comes from. */
  fromYears: number[]
  /** basis 'estimate': those years' rank before capping at the 580 line (larger when the group moved above 580). */
  rawEstimate: number | null
  /** 待核实 groups: the best tier the 580-line bound still allows (the real margin can only be smaller). */
  best: AdmittedTier | null
}

export function tierFromMargin(margin: number): Exclude<Tier, 'possiblySafe'> {
  if (margin < 0) return 'notAdmitted'
  if (margin > 1000) return 'safe'
  if (margin > 500) return 'moderate'
  return 'risky'
}

/** A 580+ group's cutoff rank from its exact rank in the nearest year(s) within {@link ESTIMATE_MAX_GAP}. */
export function estimateTopRank(record: AdmissionRecord, history: readonly AdmissionRecord[]): { rank: number; fromYears: number[] } | null {
  let gap = Infinity
  let hits: AdmissionRecord[] = []
  for (const h of history) {
    if (h.年份 === record.年份 || !h.最低排名 || is580OrAbove(h.投档线)) continue
    const d = Math.abs(h.年份 - record.年份)
    if (d > ESTIMATE_MAX_GAP || d > gap) continue
    if (d < gap) { gap = d; hits = [] }
    hits.push(h)
  }
  if (!hits.length) return null
  return {
    rank: Math.round(hits.reduce((sum, h) => sum + h.最低排名!, 0) / hits.length),
    fromYears: hits.map((h) => h.年份).sort((a, b) => a - b),
  }
}

/**
 * Classify one group-year against the user's rank. `history` is the group's records in every year;
 * it only matters for “580+” cutoffs, whose real rank is estimated from nearby years.
 */
export function assess(record: AdmissionRecord, rank: number, history: readonly AdmissionRecord[] = []): Assessment | null {
  const published = record.最低排名
  if (!published) return null
  if (!is580OrAbove(record.投档线)) {
    return { tier: tierFromMargin(published - rank), rank: published, margin: published - rank, basis: 'exact', cap: null, fromYears: [], rawEstimate: null, best: null }
  }
  const cap = published
  // Behind the 580 line: certainly below, and by more than this.
  if (cap < rank) return { tier: 'notAdmitted', rank: cap, margin: cap - rank, basis: 'bound', cap, fromYears: [], rawEstimate: null, best: null }
  const estimate = estimateTopRank(record, history)
  if (estimate) {
    const est = Math.min(estimate.rank, cap)
    return { tier: tierFromMargin(est - rank), rank: est, margin: est - rank, basis: 'estimate', cap, fromYears: estimate.fromYears, rawEstimate: estimate.rank, best: null }
  }
  return { tier: 'possiblySafe', rank: cap, margin: cap - rank, basis: 'bound', cap, fromYears: [], rawEstimate: null, best: tierFromMargin(cap - rank) as AdmittedTier }
}

export function classify(record: AdmissionRecord, rank: number, history?: readonly AdmissionRecord[]): Tier | null {
  return assess(record, rank, history)?.tier ?? null
}

/** Cutoff rank as shown: “≈” for an estimate, “≤” when only the 580-line bound is known. */
export function rankLabel(a: Pick<Assessment, 'rank' | 'basis'>): string {
  return `${a.basis === 'estimate' ? '≈' : a.basis === 'bound' ? '≤' : ''}${fmt(a.rank)}`
}

/** Margin as shown, with the same marks as {@link rankLabel}. */
export function marginLabel(a: Pick<Assessment, 'margin' | 'basis'>): string {
  return `${a.basis === 'estimate' ? '≈' : a.basis === 'bound' ? '≤' : ''}${a.margin >= 0 ? '+' : ''}${fmt(a.margin)}`
}

/** One sentence on how a 580+ group was judged; null for a published rank. */
export function basisNote(a: Assessment, zh: boolean): string | null {
  if (a.basis === 'exact' || a.cap === null) return null
  const years = a.fromYears.join(zh ? '、' : ' and ')
  if (a.basis === 'estimate' && a.rawEstimate !== null && a.rawEstimate > a.cap) {
    return zh
      ? `只公布 580 分及以上。该组 ${years} 年位次约 ${fmt(a.rawEstimate)}，今年升到 580 分以上，按不超过 580 分对应位次 ${fmt(a.cap)} 估算`
      : `Cutoff published only as 580+. The group was about ${fmt(a.rawEstimate)} in ${years} and rose above 580 this year, so it is taken as the 580-point rank ${fmt(a.cap)} at most`
  }
  if (a.basis === 'estimate') {
    return zh
      ? `只公布 580 分及以上，按 ${years} 年位次估算约 ${fmt(a.rank)}（当年 580 分对应位次 ${fmt(a.cap)}）`
      : `Cutoff published only as 580+; estimated at about ${fmt(a.rank)} from ${years} (580 points was rank ${fmt(a.cap)})`
  }
  if (a.tier === 'notAdmitted') {
    return zh
      ? `投档线在 580 分以上，你的位次在当年 580 分对应位次 ${fmt(a.cap)} 之后`
      : `Cutoff is above 580; your rank is behind the 580-point rank ${fmt(a.cap)}`
  }
  const best = a.best ? (zh ? TIER_COPY[a.best].zh : TIER_COPY[a.best].en) : ''
  return zh
    ? `只公布 580 分及以上，近 3 年无确切位次。你领先 580 分对应位次 ${fmt(a.margin)} 名，实际余量只会更小，最好为「${best}」`
    : `Cutoff published only as 580+, with no exact rank in the last 3 years. You are ${fmt(a.margin)} ahead of the 580-point rank; the real margin is smaller, at best “${best}”`
}

/** A few words for a list row: why a 580+ group sits in its tier. */
export function basisShort(a: Assessment, zh: boolean): string | null {
  if (a.basis === 'exact') return null
  if (a.basis === 'estimate') return zh ? `580+ · 按 ${a.fromYears.join('、')} 年位次估算` : `580+ · estimated from ${a.fromYears.join(', ')}`
  if (a.tier === 'notAdmitted') return zh ? '580+ · 你在 580 分线之后' : '580+ · you are behind the 580 line'
  const best = a.best ? (zh ? TIER_COPY[a.best].zh : TIER_COPY[a.best].en.toLowerCase()) : ''
  return zh ? `580+ · 无近年确切位次，最好为${best}` : `580+ · no recent exact rank; at best ${best}`
}

export interface MatchOption extends Assessment {
  group: string
  university: string
  groupNo: string
  cutoff: string | null
  year: number
}

/** All groups of a year that have a cutoff rank, classified against the user's rank. */
export function matchOptions(records: AdmissionRecord[], rank: number, byGroup?: ReadonlyMap<string, AdmissionRecord[]>): MatchOption[] {
  const options: MatchOption[] = []
  for (const record of records) {
    const a = assess(record, rank, byGroup?.get(record.组名))
    if (!a) continue
    options.push({
      ...a,
      group: record.组名,
      university: record.院校名,
      groupNo: record.组号,
      cutoff: record.投档线,
      year: record.年份,
    })
  }
  options.sort((a, b) => {
    if (a.tier === 'notAdmitted' || b.tier === 'notAdmitted') {
      if (a.tier !== b.tier) return a.tier === 'notAdmitted' ? 1 : -1
      return b.margin - a.margin
    }
    if (a.tier === 'possiblySafe' && b.tier !== 'possiblySafe') return -1
    if (b.tier === 'possiblySafe' && a.tier !== 'possiblySafe') return 1
    return a.rank - b.rank
  })
  return options
}

export function countTiers(options: MatchOption[]): Record<Tier, number> {
  const counts: Record<Tier, number> = { possiblySafe: 0, safe: 0, moderate: 0, risky: 0, notAdmitted: 0 }
  for (const option of options) counts[option.tier] += 1
  return counts
}

/* -------------------------------------------------------------------------- */
/* Subjects (选科)                                                              */
/* -------------------------------------------------------------------------- */

export const SUBJECTS = [
  { key: '物理', zh: '物理', en: 'Physics' },
  { key: '化学', zh: '化学', en: 'Chemistry' },
  { key: '生物学', zh: '生物', en: 'Biology' },
  { key: '政治', zh: '政治', en: 'Politics' },
  { key: '历史', zh: '历史', en: 'History' },
  { key: '地理', zh: '地理', en: 'Geography' },
] as const

export const SUBJECT_KEYS: string[] = SUBJECTS.map((s) => s.key)

export function subjectLabel(key: string, zh: boolean) {
  const s = SUBJECTS.find((item) => item.key === key)
  return s ? (zh ? s.zh : s.en) : key
}

/** "物理或化学" → any; "物理和化学" → all; empty / 不限科目 → open. */
export function meetsRequirement(req: string | null | undefined, subjects: string[]): boolean {
  if (!req || req === '不限科目') return true
  if (req.includes('或')) return req.split('或').some((part) => subjects.includes(part))
  return req.split('和').every((part) => subjects.includes(part))
}

export function requirementLabel(req: string, zh: boolean) {
  if (zh) return req.replace(/生物学/g, '生物')
  if (req === '不限科目') return 'Any'
  const joiner = req.includes('或') ? ' or ' : ' and '
  return req.split(/或|和/).map((part) => subjectLabel(part, false)).join(joiner)
}

/* -------------------------------------------------------------------------- */
/* Supplementary details (plans, requirements, majors, logos, aliases)         */
/* -------------------------------------------------------------------------- */

export interface UniversityDetail {
  f?: string // full name
  a?: string[] // aliases
  i?: string // intro
  l?: number // logo sprite position
  p?: Record<string, number> // total plan by year
}

export interface GroupDetail {
  p?: Record<string, [number, number] | [number, number, 1]> // [plan, reqIndex, reconstructed?]
  m?: string[] // latest majors
  h?: Record<string, string[]> // historical majors
  s?: Record<string, string> // historical source quality
}

export interface Details {
  reqs: string[]
  planNotes: Record<string, string>
  /** The year a group's current major list (`m`) describes; older years live in `h`. */
  majorsYear?: number
  logo: { cols: number; rows: number; cell: number }
  unis: Record<string, UniversityDetail>
  groups: Record<string, GroupDetail>
}

export interface GroupYearInfo {
  plan: number | null
  req: string | null
  reconstructed: boolean
}

export function groupYearInfo(details: Details | null, group: string, year: number): GroupYearInfo {
  const entry = details?.groups[group]?.p?.[String(year)]
  if (!entry) return { plan: null, req: null, reconstructed: false }
  return {
    plan: entry[0] > 0 ? entry[0] : null,
    req: details!.reqs[entry[1]] || null,
    reconstructed: entry[2] === 1,
  }
}

/**
 * A group's majors for a year. `m` belongs to `details.majorsYear`; older years live in `h`.
 * When a year has no list (not collected), the most recent earlier list is returned with
 * `fromYear` set, so the UI can label it as a reference rather than that year's catalogue.
 */
export function groupMajors(details: Details | null, group: string, year: number, latestYear: number): { majors: string[]; candidate: boolean; fromYear: number } {
  const entry = details?.groups[group]
  const majorsYear = details?.majorsYear ?? latestYear
  if (!entry) return { majors: [], candidate: false, fromYear: year }
  if (year === majorsYear && entry.m?.length) return { majors: entry.m, candidate: false, fromYear: year }
  const own = entry.h?.[String(year)]
  if (own?.length) return { majors: own, candidate: entry.s?.[String(year)] === 'candidate', fromYear: year }
  // Nothing for this year: fall back to the newest earlier list (labelled by the caller).
  const earlier = Object.keys(entry.h || {}).map(Number).filter((y) => y < year).sort((a, b) => b - a)[0]
  if (earlier && year >= majorsYear - 1) return { majors: entry.h![String(earlier)], candidate: entry.s?.[String(earlier)] === 'candidate', fromYear: earlier }
  return { majors: [], candidate: false, fromYear: year }
}

const reqYearCache = new WeakMap<Details, Map<number, boolean>>()
export function yearHasRequirements(details: Details | null, year: number) {
  if (!details) return false
  let cache = reqYearCache.get(details)
  if (!cache) reqYearCache.set(details, (cache = new Map()))
  if (!cache.has(year)) {
    const key = String(year)
    const found = Object.values(details.groups).some((g) => {
      const entry = g.p?.[key]
      return !!entry && !!details.reqs[entry[1]]
    })
    cache.set(year, found)
  }
  return cache.get(year)!
}

/* -------------------------------------------------------------------------- */
/* Search: short name, full name and aliases, best matches first.              */
/* -------------------------------------------------------------------------- */

export function nameFields(university: string, details: Details | null): string[] {
  const info = details?.unis[university]
  return [university, info?.f || '', ...(info?.a || [])]
}

/** 3 exact, 2 prefix, 1 substring, 0 none. */
export function matchScore(fields: string[], query: string): number {
  const q = query.trim().toLowerCase()
  if (!q) return 1
  let best = 0
  for (const raw of fields) {
    const field = raw.toLowerCase()
    if (!field) continue
    if (field === q) return 3
    if (field.startsWith(q)) best = Math.max(best, 2)
    else if (best < 1 && field.includes(q)) best = 1
  }
  return best
}

/** Keep only the strongest tier of matches when there are strong ones (e.g. "复旦" → 复旦大学 first). */
export function searchBy<T>(items: T[], query: string, fieldsOf: (item: T) => string[]): T[] {
  if (!query.trim()) return items
  const scored = items.map((item) => ({ item, score: matchScore(fieldsOf(item), query) })).filter((x) => x.score > 0)
  const best = scored.reduce((m, x) => Math.max(m, x.score), 0)
  return scored
    .filter((x) => best < 2 || x.score >= 2)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.item)
}

export const SERIES_COLORS = ['#1f6f93', '#b0533f', '#3c8461', '#b07c1f', '#6d5ba3', '#8c6a4f']
