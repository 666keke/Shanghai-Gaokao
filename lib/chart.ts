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
  if (zh) return `${(value / 10000).toFixed(value % 10000 === 0 ? 0 : 1)}万`
  return `${Math.round(value / 1000)}k`
}
