'use client'

import { useEffect, useRef, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { keepToasts } from '../lib/utils'
import { Download, Share2, X } from 'lucide-react'
import { useCopy } from '../contexts/LanguageContext'
import type { Tier } from '../lib/admission'
import { niceRankAxis, shortRank } from '../lib/chart'

/* -------------------------------------------------------------------------- */
/* Spec                                                                       */
/* -------------------------------------------------------------------------- */

export interface CardSpec {
  zh: boolean
  /** Small pill above the hero, e.g. "我的全市位次". */
  badge: string
  /** Right-hand pill in the header, e.g. "2025". */
  year?: string
  /** Giant headline: the rank, or the names being compared. */
  hero: string
  heroSub: string
  stat?: { value: string; label: string; percent: number; percentLabel: string }
  tiers?: { tier: Tier; label: string; count: number }[]
  chart?: { years: number[]; series: { name: string; values: (number | null)[] }[] }
  listTitle: string
  rows: { title: string; sub?: string; value: string; note?: string; tier?: Tier; trend?: 'up' | 'down' | 'flat' }[]
  footer: string
  fileName: string
}

/* -------------------------------------------------------------------------- */
/* Themes                                                                     */
/* -------------------------------------------------------------------------- */

type Blob4 = [color: string, alpha: number, x: number, y: number, radius: number]
interface Theme {
  zh: string
  en: string
  dark: boolean
  base: [string, string]
  blobs: Blob4[]
  fg: string
  soft: string
  faint: string
  glass: string
  glassLine: string
  accent: string
  heroTint: string
  swatch: string
}

const TIER_ON_DARK: Record<Tier, string> = { possiblySafe: '#c4b5fd', safe: '#6ee7b7', moderate: '#fcd34d', risky: '#fda4af', notAdmitted: '#d4d4d8' }
const TIER_ON_LIGHT: Record<Tier, string> = { possiblySafe: '#7c3aed', safe: '#059669', moderate: '#d97706', risky: '#e11d48', notAdmitted: '#71717a' }
const SERIES_DARK = ['#60a5fa', '#f472b6', '#34d399', '#fbbf24', '#a78bfa', '#fb923c']
const SERIES_LIGHT = ['#2563eb', '#db2777', '#059669', '#d97706', '#7c3aed', '#ea580c']

export const THEMES = {
  dusk: {
    zh: '暮光', en: 'Dusk', dark: true,
    base: ['#140f33', '#2a1352'],
    blobs: [['#7c3aed', 0.85, 0.12, 0.1, 760], ['#ec4899', 0.6, 1.0, 0.38, 720], ['#f59e0b', 0.5, 0.15, 0.98, 820], ['#3b82f6', 0.4, 0.95, 0.92, 640]],
    fg: '#ffffff', soft: 'rgba(255,255,255,0.72)', faint: 'rgba(255,255,255,0.28)',
    glass: 'rgba(255,255,255,0.1)', glassLine: 'rgba(255,255,255,0.22)',
    accent: '#7c3aed', heroTint: '#f9a8d4',
    swatch: 'linear-gradient(135deg, #7c3aed, #ec4899 55%, #f59e0b)',
  },
  ocean: {
    zh: '深海', en: 'Ocean', dark: true,
    base: ['#04112b', '#0a2547'],
    blobs: [['#2563eb', 0.8, 0.1, 0.12, 760], ['#06b6d4', 0.55, 1.0, 0.4, 700], ['#10b981', 0.45, 0.12, 0.95, 820], ['#6366f1', 0.4, 0.9, 0.95, 620]],
    fg: '#ffffff', soft: 'rgba(255,255,255,0.72)', faint: 'rgba(255,255,255,0.28)',
    glass: 'rgba(255,255,255,0.09)', glassLine: 'rgba(255,255,255,0.2)',
    accent: '#2563eb', heroTint: '#67e8f9',
    swatch: 'linear-gradient(135deg, #2563eb, #06b6d4 55%, #10b981)',
  },
  peach: {
    zh: '蜜桃', en: 'Peach', dark: false,
    base: ['#fff7ed', '#fdf2f8'],
    blobs: [['#fdba74', 0.6, 0.08, 0.1, 720], ['#f9a8d4', 0.55, 1.0, 0.35, 720], ['#c4b5fd', 0.5, 0.1, 0.95, 820], ['#fde68a', 0.55, 0.95, 0.95, 620]],
    fg: '#1c1917', soft: 'rgba(28,25,23,0.62)', faint: 'rgba(28,25,23,0.16)',
    glass: 'rgba(255,255,255,0.58)', glassLine: 'rgba(255,255,255,0.95)',
    accent: '#e11d48', heroTint: '#7c3aed',
    swatch: 'linear-gradient(135deg, #fdba74, #f9a8d4 55%, #c4b5fd)',
  },
} satisfies Record<string, Theme>

export type ThemeKey = keyof typeof THEMES
const THEME_KEY = 'gaokao_story_theme'

/* -------------------------------------------------------------------------- */
/* Drawing helpers                                                            */
/* -------------------------------------------------------------------------- */

const W = 1080
const H = 1920
const PX = 84
const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'

// Lucide-style 24×24 stroke icons, drawn with Path2D so they match the site.
const CIRCLE = 'M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0'
const ICONS: Record<string, string[]> = {
  cap: ['M22 10v6M2 10l10-5 10 5-10 5z', 'M6 12v5c3 3 9 3 12 0v-5'],
  possiblySafe: [CIRCLE, 'M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3', 'M12 17h.01'],
  safe: ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z', 'm9 12 2 2 4-4'],
  moderate: ['m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z', 'm2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z', 'M7 21h10', 'M12 3v18', 'M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2'],
  risky: ['M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z'],
  notAdmitted: [CIRCLE, 'M8 12h8'],
  target: [CIRCLE, 'M18 12a6 6 0 1 1-12 0a6 6 0 1 1 12 0', 'M14 12a2 2 0 1 1-4 0a2 2 0 1 1 4 0'],
  chart: ['M3 3v18h18', 'm19 9-5 5-4-4-3 3'],
  link: ['M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71', 'M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71'],
  sparkle: ['M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z'],
  up: ['M7 7h10v10', 'M7 17 17 7'],
  down: ['m7 7 10 10', 'M17 7v10H7'],
  flat: ['M5 12h14'],
}

function icon(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, size: number, color: string, weight = 2) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size / 24, size / 24)
  ctx.strokeStyle = color
  ctx.lineWidth = weight
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const d of ICONS[name] || []) ctx.stroke(new Path2D(d))
  ctx.restore()
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, h / 2, w / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

function font(size: number, weight = 600) {
  return `${weight} ${size}px ${FONT}`
}

function fit(ctx: CanvasRenderingContext2D, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text
  let t = text
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1)
  return `${t}…`
}

function glassCard(ctx: CanvasRenderingContext2D, t: Theme, x: number, y: number, w: number, h: number, r = 44) {
  ctx.save()
  if (!t.dark) {
    ctx.shadowColor = 'rgba(120, 60, 40, 0.12)'
    ctx.shadowBlur = 40
    ctx.shadowOffsetY = 12
  }
  rr(ctx, x, y, w, h, r)
  ctx.fillStyle = t.glass
  ctx.fill()
  ctx.restore()
  rr(ctx, x + 1, y + 1, w - 2, h - 2, r)
  ctx.strokeStyle = t.glassLine
  ctx.lineWidth = 2
  ctx.stroke()
}

function pill(ctx: CanvasRenderingContext2D, t: Theme, x: number, y: number, text: string, size: number, iconName?: string, align: 'left' | 'right' = 'left') {
  ctx.font = font(size, 650)
  const padX = size * 0.8
  const iconSize = iconName ? size * 1.05 : 0
  const gap = iconName ? size * 0.4 : 0
  const w = padX * 2 + iconSize + gap + ctx.measureText(text).width
  const h = size * 2
  const left = align === 'right' ? x - w : x
  rr(ctx, left, y, w, h, h / 2)
  ctx.fillStyle = t.glass
  ctx.fill()
  ctx.strokeStyle = t.glassLine
  ctx.lineWidth = 2
  ctx.stroke()
  if (iconName) icon(ctx, iconName, left + padX, y + (h - iconSize) / 2, iconSize, t.fg, 2.2)
  ctx.fillStyle = t.fg
  ctx.textBaseline = 'middle'
  ctx.fillText(text, left + padX + iconSize + gap, y + h / 2 + 1)
  ctx.textBaseline = 'alphabetic'
  return w
}

function paintBackground(ctx: CanvasRenderingContext2D, t: Theme) {
  const base = ctx.createLinearGradient(0, 0, W, H)
  base.addColorStop(0, t.base[0])
  base.addColorStop(1, t.base[1])
  ctx.fillStyle = base
  ctx.fillRect(0, 0, W, H)
  for (const [color, alpha, fx, fy, radius] of t.blobs) {
    const g = ctx.createRadialGradient(fx * W, fy * H, 0, fx * W, fy * H, radius)
    g.addColorStop(0, hexA(color, alpha))
    g.addColorStop(1, hexA(color, 0))
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
  }
  // Film grain keeps the gradient from banding and gives it texture.
  const n = document.createElement('canvas')
  n.width = n.height = 140
  const g = n.getContext('2d')!
  const img = g.createImageData(140, 140)
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() * 255
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v
    img.data[i + 3] = t.dark ? 16 : 12
  }
  g.putImageData(img, 0, 0)
  ctx.fillStyle = ctx.createPattern(n, 'repeat')!
  ctx.fillRect(0, 0, W, H)
}

function hexA(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`
}

/* -------------------------------------------------------------------------- */
/* Story renderer                                                             */
/* -------------------------------------------------------------------------- */

export function renderStory(spec: CardSpec, t: Theme): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const tierColor = t.dark ? TIER_ON_DARK : TIER_ON_LIGHT
  const series = t.dark ? SERIES_DARK : SERIES_LIGHT
  paintBackground(ctx, t)

  // Story progress bars.
  const segW = (W - PX * 2 - 24) / 3
  for (let i = 0; i < 3; i++) {
    rr(ctx, PX + i * (segW + 12), 60, segW, 7, 4)
    ctx.fillStyle = i === 0 ? t.fg : t.faint
    ctx.fill()
  }

  // Header: mark, name, year.
  let y = 112
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.18)'
  ctx.shadowBlur = 24
  ctx.shadowOffsetY = 6
  rr(ctx, PX, y, 76, 76, 24)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.restore()
  icon(ctx, 'cap', PX + 17, y + 17, 42, t.accent, 2.4)
  ctx.fillStyle = t.fg
  ctx.font = font(34, 700)
  ctx.fillText(spec.zh ? '上海高考志愿分析' : 'Shanghai Gaokao', PX + 100, y + 36)
  ctx.fillStyle = t.soft
  ctx.font = font(24, 500)
  ctx.fillText(spec.zh ? '本科普通批 · 历年投档位次' : 'Undergraduate batch · past cutoffs', PX + 100, y + 70)
  if (spec.year) pill(ctx, t, W - PX, y + 12, spec.year, 26, undefined, 'right')

  // Badge and hero.
  y = 290
  pill(ctx, t, PX, y, spec.badge, 28, 'sparkle')
  y += 56 + 40
  let size = 230
  ctx.font = font(size, 800)
  while (size > 88 && ctx.measureText(spec.hero).width > W - PX * 2) {
    size -= 6
    ctx.font = font(size, 800)
  }
  const heroGrad = ctx.createLinearGradient(0, y, 0, y + size)
  heroGrad.addColorStop(0, t.fg)
  heroGrad.addColorStop(1, t.heroTint)
  ctx.fillStyle = heroGrad
  ctx.fillText(spec.hero, PX - size * 0.04, y + size * 0.8)
  y += size * 1.0
  ctx.fillStyle = t.soft
  ctx.font = font(30, 500)
  ctx.fillText(fit(ctx, spec.heroSub, W - PX * 2), PX, y + 30)
  y += 30 + 48

  // Stat card with a tier donut.
  if (spec.stat) {
    const h = 272
    glassCard(ctx, t, PX, y, W - PX * 2, h)
    ctx.fillStyle = t.fg
    let statSize = 120
    ctx.font = font(statSize, 800)
    while (statSize > 72 && ctx.measureText(spec.stat.value).width > 520) {
      statSize -= 4
      ctx.font = font(statSize, 800)
    }
    ctx.fillText(spec.stat.value, PX + 48, y + 146)
    ctx.fillStyle = t.soft
    ctx.font = font(30, 600)
    ctx.fillText(spec.stat.label, PX + 52, y + 204)

    const cx = W - PX - 48 - 112
    const cy = y + h / 2
    const radius = 92
    const total = (spec.tiers || []).reduce((s, x) => s + x.count, 0)
    ctx.lineWidth = 30
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.arc(cx, cy, radius, 0, Math.PI * 2)
    ctx.strokeStyle = t.faint
    ctx.stroke()
    let start = -Math.PI / 2
    const parts = (spec.tiers || []).filter((x) => x.count > 0)
    for (const part of parts) {
      const sweep = (part.count / Math.max(total, 1)) * Math.PI * 2 * spec.stat.percent
      const gap = parts.length > 1 ? 0.14 : 0
      if (sweep - gap > 0.01) {
        ctx.beginPath()
        ctx.arc(cx, cy, radius, start + gap / 2, start + sweep - gap / 2)
        ctx.strokeStyle = tierColor[part.tier]
        ctx.stroke()
      }
      start += sweep
    }
    ctx.lineCap = 'butt'
    ctx.textAlign = 'center'
    ctx.fillStyle = t.fg
    ctx.font = font(48, 800)
    ctx.fillText(`${Math.round(spec.stat.percent * 100)}%`, cx, cy + 10)
    ctx.fillStyle = t.soft
    let labelSize = 22
    ctx.font = font(labelSize, 600)
    // Keep the caption inside the ring's hole.
    while (labelSize > 14 && ctx.measureText(spec.stat.percentLabel).width > (radius - 24) * 2 - 12) {
      labelSize -= 1
      ctx.font = font(labelSize, 600)
    }
    ctx.fillText(spec.stat.percentLabel, cx, cy + 44)
    ctx.textAlign = 'left'
    y += h + 36
  }

  // Tier stickers: tilted white pills, like stickers dropped on a story.
  if (spec.tiers?.length) {
    let x = PX
    const tilts = [-4, 3, -2.5, 3.5]
    spec.tiers.forEach((part, i) => {
      if (!part.count) return
      ctx.font = font(32, 700)
      const text = `${part.label} ${part.count.toLocaleString('en-US')}`
      const w = 36 + 34 + 14 + ctx.measureText(text).width + 36
      if (x + w > W - PX + 10) return
      ctx.save()
      ctx.translate(x + w / 2, y + 40 + (i % 2) * 10)
      ctx.rotate((tilts[i % tilts.length] * Math.PI) / 180)
      ctx.shadowColor = 'rgba(0,0,0,0.22)'
      ctx.shadowBlur = 22
      ctx.shadowOffsetY = 8
      rr(ctx, -w / 2, -38, w, 76, 38)
      ctx.fillStyle = '#ffffff'
      ctx.fill()
      ctx.shadowColor = 'transparent'
      icon(ctx, part.tier, -w / 2 + 36, -17, 34, TIER_ON_LIGHT[part.tier], 2.4)
      ctx.fillStyle = '#18181b'
      ctx.textBaseline = 'middle'
      ctx.fillText(text, -w / 2 + 36 + 34 + 14, 2)
      ctx.textBaseline = 'alphabetic'
      ctx.restore()
      x += w + 22
    })
    y += 104 + 30
  }

  // Line chart for comparisons.
  if (spec.chart) {
    const h = 500
    glassCard(ctx, t, PX, y, W - PX * 2, h)
    const values = spec.chart.series.flatMap((s) => s.values.filter((v): v is number => v !== null))
    const axis = niceRankAxis(values, 4)
    const left = PX + 120
    const right = W - PX - 56
    const top = y + 64
    const bottom = y + h - 92
    const [lo, hi] = axis.domain
    const yOf = (v: number) => top + ((v - lo) / Math.max(1, hi - lo)) * (bottom - top)
    const n = spec.chart.years.length
    const xOf = (i: number) => left + (n > 1 ? (i / (n - 1)) * (right - left) : (right - left) / 2)
    ctx.font = font(22, 600)
    ctx.textAlign = 'right'
    for (const tick of axis.ticks) {
      ctx.strokeStyle = t.faint
      ctx.lineWidth = 2
      ctx.setLineDash([2, 10])
      ctx.beginPath()
      ctx.moveTo(left, yOf(tick))
      ctx.lineTo(right, yOf(tick))
      ctx.stroke()
      ctx.setLineDash([])
      ctx.fillStyle = t.soft
      ctx.fillText(shortRank(tick, spec.zh), left - 24, yOf(tick) + 8)
    }
    ctx.textAlign = 'center'
    spec.chart.years.forEach((year, i) => {
      ctx.fillStyle = t.soft
      ctx.fillText(String(year), xOf(i), bottom + 56)
    })
    ctx.textAlign = 'left'
    spec.chart.series.forEach((s, si) => {
      const color = series[si % series.length]
      ctx.save()
      ctx.strokeStyle = color
      ctx.lineWidth = 7
      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'
      if (t.dark) {
        ctx.shadowColor = color
        ctx.shadowBlur = 24
      }
      ctx.beginPath()
      let pen = false
      s.values.forEach((v, i) => {
        if (v === null) { pen = false; return }
        if (pen) ctx.lineTo(xOf(i), yOf(v))
        else ctx.moveTo(xOf(i), yOf(v))
        pen = true
      })
      ctx.stroke()
      ctx.restore()
      s.values.forEach((v, i) => {
        if (v === null) return
        ctx.beginPath()
        ctx.arc(xOf(i), yOf(v), 9, 0, Math.PI * 2)
        ctx.fillStyle = t.dark ? t.base[1] : '#ffffff'
        ctx.fill()
        ctx.lineWidth = 5
        ctx.strokeStyle = color
        ctx.stroke()
      })
    })
    y += h + 44
  }

  // List card: as many rows as fit above the link sticker.
  const listBottom = 1650
  const rowH = spec.chart ? 88 : 92
  const headH = 96
  const maxRows = Math.max(0, Math.floor((listBottom - y - headH - 24) / rowH))
  const rows = spec.rows.slice(0, Math.min(maxRows, 6))
  if (rows.length) {
    const h = headH + rows.length * rowH + 24
    glassCard(ctx, t, PX, y, W - PX * 2, h)
    icon(ctx, spec.chart ? 'chart' : 'target', PX + 44, y + 36, 32, t.fg, 2.2)
    ctx.fillStyle = t.fg
    ctx.font = font(32, 700)
    ctx.fillText(fit(ctx, spec.listTitle, W - PX * 2 - 140), PX + 92, y + 64)
    rows.forEach((row, i) => {
      const ry = y + headH + i * rowH
      if (i) {
        ctx.strokeStyle = t.faint
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(PX + 44, ry)
        ctx.lineTo(W - PX - 44, ry)
        ctx.stroke()
      }
      let textX = PX + 44
      if (spec.chart) {
        ctx.beginPath()
        ctx.arc(textX + 10, ry + rowH / 2, 10, 0, Math.PI * 2)
        ctx.fillStyle = series[i % series.length]
        ctx.fill()
        textX += 40
      }
      ctx.fillStyle = t.fg
      ctx.font = font(34, 650)
      ctx.fillText(fit(ctx, row.title, 520), textX, ry + (row.sub ? 44 : 56))
      if (row.sub) {
        ctx.fillStyle = t.soft
        ctx.font = font(24, 500)
        ctx.fillText(fit(ctx, row.sub, 540), textX, ry + 78)
      }
      // Right: value and a coloured chip.
      const rightEdge = W - PX - 44
      ctx.textAlign = 'right'
      ctx.fillStyle = t.fg
      ctx.font = font(36, 750)
      ctx.fillText(row.value, rightEdge, ry + (row.note ? 44 : 58))
      ctx.textAlign = 'left'
      if (row.note) {
        const chipColor = row.tier ? tierColor[row.tier] : row.trend === 'up' ? tierColor.safe : row.trend === 'down' ? tierColor.risky : t.soft
        ctx.font = font(22, 700)
        const iconName = row.tier ?? row.trend
        const iw = iconName ? 22 + 6 : 0
        const cw = ctx.measureText(row.note).width + 28 + iw
        const cx = rightEdge - cw
        rr(ctx, cx, ry + 56, cw, 34, 17)
        ctx.fillStyle = hexA(chipColor.startsWith('#') ? chipColor : '#888888', t.dark ? 0.2 : 0.12)
        ctx.fill()
        if (iconName) icon(ctx, iconName, cx + 12, ry + 62, 22, chipColor, 2.4)
        ctx.fillStyle = chipColor
        ctx.textBaseline = 'middle'
        ctx.fillText(row.note, cx + 14 + iw, ry + 74)
        ctx.textBaseline = 'alphabetic'
      }
    })
  }

  // Link sticker.
  ctx.font = font(30, 700)
  const url = '666keke.github.io/Shanghai-Gaokao'
  const lw = 40 + 34 + 14 + ctx.measureText(url).width + 40
  const lx = (W - lw) / 2
  const ly = 1700
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.22)'
  ctx.shadowBlur = 28
  ctx.shadowOffsetY = 10
  rr(ctx, lx, ly, lw, 84, 42)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.restore()
  icon(ctx, 'link', lx + 40, ly + 25, 34, t.accent, 2.6)
  ctx.fillStyle = t.accent
  ctx.textBaseline = 'middle'
  ctx.fillText(url, lx + 40 + 34 + 14, ly + 44)
  ctx.textBaseline = 'alphabetic'

  ctx.textAlign = 'center'
  ctx.fillStyle = t.soft
  ctx.font = font(22, 500)
  ctx.fillText(fit(ctx, spec.footer, W - PX * 2), W / 2, 1852)
  ctx.textAlign = 'left'
  return canvas
}

/* -------------------------------------------------------------------------- */
/* Button + preview dialog                                                    */
/* -------------------------------------------------------------------------- */

export default function ShareCardButton({
  build,
  disabled,
  className = 'btn btn-outline',
  label,
}: {
  build: () => CardSpec
  disabled?: boolean
  className?: string
  label?: string
}) {
  const { zh, c } = useCopy()
  const [open, setOpen] = useState(false)
  const [theme, setTheme] = useState<ThemeKey>('dusk')
  const [image, setImage] = useState<{ url: string; blob: Blob; name: string } | null>(null)
  const [canShare, setCanShare] = useState(false)
  const current = useRef<string | null>(null)

  useEffect(() => {
    setCanShare(typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof navigator.canShare === 'function')
    try {
      const saved = localStorage.getItem(THEME_KEY)
      if (saved && saved in THEMES) setTheme(saved as ThemeKey)
    } catch {
      /* storage unavailable */
    }
  }, [])

  // Render on open and whenever the theme changes; keep the old image until the new one is ready.
  useEffect(() => {
    if (!open) return
    let alive = true
    const spec = build()
    const frame = requestAnimationFrame(() => {
      renderStory(spec, THEMES[theme]).toBlob((blob) => {
        if (!alive || !blob) return
        const url = URL.createObjectURL(blob)
        if (current.current) URL.revokeObjectURL(current.current)
        current.current = url
        setImage({ url, blob, name: spec.fileName })
      }, 'image/png')
    })
    return () => {
      alive = false
      cancelAnimationFrame(frame)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, theme])

  useEffect(() => () => { if (current.current) URL.revokeObjectURL(current.current) }, [])

  const pickTheme = (key: ThemeKey) => {
    setTheme(key)
    try { localStorage.setItem(THEME_KEY, key) } catch { /* ignore */ }
  }

  const share = async () => {
    if (!image) return
    try {
      const file = new File([image.blob], image.name, { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] })
    } catch {
      /* cancelled */
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button type="button" className={className} disabled={disabled}>
          <Share2 className="h-4 w-4" />
          {label ?? c('分享卡片', 'Share card')}
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content onInteractOutside={keepToasts} className="sheet" aria-describedby={undefined}>
          <div className="sheet-grip" aria-hidden="true" />
          <div className="sheet-head">
            <Dialog.Title>{c('分享卡片', 'Share card')}</Dialog.Title>
            <Dialog.Close className="icon-btn" aria-label={c('关闭', 'Close')}><X className="h-5 w-5" /></Dialog.Close>
          </div>
          <div className="sheet-body">
            <div className="story-stage">
              {image ? <img className="story-preview" src={image.url} alt={c('分享卡片预览', 'Share card preview')} /> : <div className="story-preview skeleton" />}
            </div>
            <div className="theme-picker" role="radiogroup" aria-label={c('卡片主题', 'Card theme')}>
              {(Object.keys(THEMES) as ThemeKey[]).map((key) => (
                <button key={key} type="button" role="radio" aria-checked={theme === key} className="theme-swatch" onClick={() => pickTheme(key)}>
                  <span style={{ background: THEMES[key].swatch }} />
                  {zh ? THEMES[key].zh : THEMES[key].en}
                </button>
              ))}
            </div>
            <p className="hint mt-2 text-center">{c('1080 × 1920 竖版，适合快拍与动态', '1080 × 1920 portrait, made for stories')}</p>
          </div>
          <div className="sheet-foot">
            {canShare ? <button type="button" className="btn btn-ghost" onClick={share} disabled={!image}><Share2 className="h-4 w-4" />{c('分享', 'Share')}</button> : <span />}
            <a className="btn btn-primary" href={image?.url} download={image?.name} aria-disabled={!image}>
              <Download className="h-4 w-4" />{c('保存图片', 'Save image')}
            </a>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
