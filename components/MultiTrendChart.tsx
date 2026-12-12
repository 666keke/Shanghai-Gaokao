'use client'

import { useMemo } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipProps } from 'recharts'
import { useReducedMotion } from 'framer-motion'
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { useCopy } from '../contexts/LanguageContext'
import { SERIES_COLORS, fmt, type AdmissionRecord } from '../lib/admission'
import { niceRankAxis, shortRank } from '../lib/chart'

type Mode = 'university' | 'majorGroup'
type Row = Pick<AdmissionRecord, '院校名' | '组名' | '年份' | '最低排名'>

/** University mode: mean of its groups' cutoff ranks; group mode: the group's cutoff rank. */
export function averageRankByYear(data: Row[], item: string, mode: Mode, yearsAsc: number[]) {
  return yearsAsc.map((year) => {
    const ranks = data
      .filter((r) => r.年份 === year && r.最低排名 && (mode === 'university' ? r.院校名 === item : r.组名 === item))
      .map((r) => r.最低排名!)
    return { year, value: ranks.length ? Math.round(ranks.reduce((s, v) => s + v, 0) / ranks.length) : null }
  })
}

function ChartTooltip({ active, payload, label }: TooltipProps<number, string>) {
  if (!active || !payload?.length) return null
  const rows = [...payload].filter((p) => typeof p.value === 'number').sort((a, b) => Number(a.value) - Number(b.value))
  return (
    <div className="chart-tip">
      <p>{label}</p>
      <ul className="grid gap-1">
        {rows.map((p) => (
          <li key={String(p.dataKey)}>
            <span className="series-dot" style={{ background: p.color }} />
            <span className="max-w-[140px] truncate">{p.name}</span>
            <b>{fmt(Number(p.value))}</b>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function MultiTrendChart({ items, data, mode, years }: { items: string[]; data: Row[]; mode: Mode; years: number[] }) {
  const { zh, c } = useCopy()
  const reduced = useReducedMotion()
  const yearsAsc = useMemo(() => [...years].sort((a, b) => a - b), [years])

  const series = useMemo(() => items.map((item, i) => ({
    item,
    color: SERIES_COLORS[i % SERIES_COLORS.length],
    points: averageRankByYear(data, item, mode, yearsAsc),
  })), [items, data, mode, yearsAsc])

  const chartData = useMemo(() => yearsAsc.map((year, yi) => {
    const row: Record<string, number | null> = { year }
    for (const s of series) row[s.item] = s.points[yi].value
    return row
  }), [yearsAsc, series])

  const axis = useMemo(() => niceRankAxis(series.flatMap((s) => s.points.map((p) => p.value ?? NaN))), [series])

  const hasData = series.some((s) => s.points.some((p) => p.value !== null))
  if (!hasData) return <p className="py-12 text-center text-sm text-ink-3">{c('所选对象没有位次记录', 'No rank records for this selection')}</p>

  return (
    <div>
      <div className="trend-heading">
        <h3>{c('录取位次走势', 'Admission rank trend')}</h3>
        <span>{mode === 'university' ? c('各组平均最低位次 · 越靠上越靠前', 'Average group cutoff rank · higher is better') : c('最低投档位次 · 越靠上越靠前', 'Cutoff rank · higher is better')}</span>
      </div>
      <div className="trend-legend">
        {series.map((s) => <span key={s.item}><span className="series-dot" style={{ background: s.color }} />{s.item}</span>)}
      </div>
      <div className="trend-canvas">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis dataKey="year" stroke="var(--ink-3)" fontSize={12} tickLine={false} axisLine={false} dy={8} padding={{ left: 12, right: 12 }} />
            <YAxis reversed stroke="var(--ink-3)" fontSize={12} width={48} tickLine={false} axisLine={false} domain={axis.domain} ticks={axis.ticks} tickFormatter={(v: number) => shortRank(v, zh)} padding={{ top: 8, bottom: 8 }} />
            <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'var(--line-strong)', strokeDasharray: '4 4' }} />
            {series.map((s) => (
              <Line key={s.item} type="monotone" dataKey={s.item} name={s.item} stroke={s.color} strokeWidth={2.5} isAnimationActive={!reduced} animationDuration={500} dot={{ r: 3.5, fill: '#fff', stroke: s.color, strokeWidth: 2 }} activeDot={{ r: 5.5, fill: s.color, stroke: '#fff', strokeWidth: 2 }} connectNulls={false} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="stat-cards">
        {series.map((s) => {
          const values = s.points.filter((p) => p.value !== null).map((p) => p.value!)
          const avg = values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null
          const delta = values.length >= 2 ? values[values.length - 1] - values[0] : null
          const rising = delta !== null && delta < -300
          const falling = delta !== null && delta > 300
          const Icon = rising ? ArrowUpRight : falling ? ArrowDownRight : Minus
          return (
            <div key={s.item} className="stat-card">
              <p title={s.item}><span className="series-dot" style={{ background: s.color }} />{s.item}</p>
              <b>{fmt(avg)}</b>
              <span style={{ color: rising ? 'var(--safe)' : falling ? 'var(--reach)' : undefined }}>
                <Icon />
                {delta === null ? '—' : rising ? c('位次上升', 'Rising') : falling ? c('位次下降', 'Falling') : c('基本持平', 'Stable')}
                {delta !== null && <span className="num text-ink-3">{delta > 0 ? '+' : ''}{fmt(delta)}</span>}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
