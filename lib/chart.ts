import type { AdmissionRecord } from './admission'

/** Round axis bounds and evenly spaced ticks (1/2/2.5/5 × 10ⁿ) for rank charts. */
export function niceRankAxis(values: number[], targetTicks = 4): { domain: [number, number]; ticks: number[] } {
  const finite = values.filter((v) => Number.isFinite(v))
  if (!finite.length) return { domain: [0, 1000], ticks: [0, 500, 1000] }
  let min = Math.min(...finite)
  let max = Math.max(...finite)
  if (min === max) {
    min -= 500
    max += 500
  }
  const raw = (max - min) / targetTicks
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= raw) ?? raw
  const lo = Math.max(0, Math.floor(min / step) * step)
  const hi = Math.ceil(max / step) * step
  const ticks: number[] = []
  for (let v = lo; v <= hi + step / 1000; v += step) ticks.push(Math.round(v))
  return { domain: [lo, hi], ticks }
}

/** Compact rank label: 12,000 → 1.2万 (zh) / 12k (en). */
export function shortRank(value: number, zh: boolean) {
  if (value < 10000) return value.toLocaleString('en-US')
  // Number() drops trailing zeros: 1.25万, 1.5万, 2万.
  if (zh) return `${Number((value / 10000).toFixed(2))}万`
  return `${Number((value / 1000).toFixed(1))}k`
}

export type TrendMode = 'university' | 'majorGroup'
export type TrendRow = Pick<AdmissionRecord, '院校名' | '组名' | '年份' | '最低排名'>

/** University mode: mean of its groups' cutoff ranks; group mode: the group's cutoff rank. */
export function averageRankByYear(data: TrendRow[], item: string, mode: TrendMode, yearsAsc: number[]) {
  return yearsAsc.map((year) => {
    const ranks = data
      .filter((r) => r.年份 === year && r.最低排名 && (mode === 'university' ? r.院校名 === item : r.组名 === item))
      .map((r) => r.最低排名!)
    return { year, value: ranks.length ? Math.round(ranks.reduce((s, v) => s + v, 0) / ranks.length) : null }
  })
}

