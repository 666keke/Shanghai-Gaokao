import { SERIES_COLORS, fmt, type Tier } from './admission'
import { niceRankAxis, shortRank } from './chart'

/**
 * The picture behind 分享: a 3:4 portrait (Xiaohongshu's cover shape) set like the site itself, with
 * its hairline frame and nodes, display figures and tier colours. Loaded only when a card is opened.
 */
export interface CardSpec {
  zh: boolean
  /** Small label above the headline. */
  badge: string
  /** Capsule in the header, e.g. "2026". */
  year?: string
  /** Headline: the rank, or what is being compared. */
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

interface Theme {
  zh: string
  en: string
  bg: [string, string]
  line: string
  node: string
  ink: string
  ink2: string
  ink3: string
  hero: string
  surface: string
  shade: string
  track: string
  mark: [string, string]
  tiers: Record<Tier, string>
  series: string[]
  swatch: string
}

const TIERS: Record<Tier, string> = { possiblySafe: '#7c3aed', safe: '#04835b', moderate: '#b8620a', risky: '#d3163f', notAdmitted: '#71717a' }

const PAPER: Theme = {
  zh: '纸白', en: 'Paper',
  bg: ['#ffffff', '#f8f8fa'],
  line: '#e6e7eb', node: '#c4c7ce',
  ink: '#0b0b0c', ink2: '#4b4b53', ink3: '#65656d', hero: '#0b0b0c',
  surface: '#ffffff', shade: 'rgba(11,11,12,0.10)', track: '#ededf0',
  mark: ['#2a2a30', '#0b0b0c'],
  tiers: TIERS, series: SERIES_COLORS,
  swatch: 'linear-gradient(160deg, #ffffff, #ececf0)',
}

export const THEMES = {
  paper: PAPER,
  sky: {
    ...PAPER,
    zh: '晴蓝', en: 'Sky',
    bg: ['#dfeaff', '#f9fbff'],
    line: '#cddbf6', node: '#9db7e6',
    ink2: '#3f4a63', ink3: '#56627c', hero: '#1b52c4',
    shade: 'rgba(27,82,196,0.14)', track: '#dbe6fb',
    swatch: 'linear-gradient(160deg, #a9c6ff, #eef4ff)',
  },
  ink: {
    ...PAPER,
    zh: '墨黑', en: 'Ink',
    bg: ['#232329', '#0b0b0c'],
    line: 'rgba(255,255,255,0.13)', node: 'rgba(255,255,255,0.36)',
    ink: '#ffffff', ink2: '#c9c9d1', ink3: '#a1a1ab', hero: '#ffffff',
    surface: 'rgba(255,255,255,0.1)', shade: 'rgba(0,0,0,0.3)', track: 'rgba(255,255,255,0.12)',
    mark: ['#3b3b43', '#1b1b1f'],
    tiers: { possiblySafe: '#b9a2ff', safe: '#4fd6a2', moderate: '#f5b454', risky: '#ff8199', notAdmitted: '#b4b4bd' },
    series: ['#6cb8e0', '#ec8f79', '#74c79b', '#e6b65a', '#aa98e6', '#cda584'],
    swatch: 'linear-gradient(160deg, #3b3b43, #0b0b0c)',
  },
} satisfies Record<string, Theme>

export type ThemeKey = keyof typeof THEMES

/** Drawn on a 1080 × 1440 sheet, saved at 1242 × 1656. */
const W = 1080
const H = 1440
export const CARD_SIZE = [1242, 1656] as const
const RAIL = 48
const LEFT = 96
const RIGHT = W - LEFT
const SANS = '"Geist Variable", -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif'

const text = (size: number, weight = 400) => `${weight} ${size}px ${SANS}`
/** Cal Sans has one weight and no Chinese; Chinese headlines use the system face at 600. */
const display = (size: number, sample: string) => (/[\u3000-\u9fff]/.test(sample) ? text(size, 600) : `400 ${size}px "Cal Sans", ${SANS}`)

// The site's icons (lucide, 24 × 24 strokes).
const CIRCLE = 'M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0'
const ICONS: Record<string, string[]> = {
  possiblySafe: [CIRCLE, 'M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3', 'M12 17h.01'],
  safe: ['M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z', 'm9 12 2 2 4-4'],
  moderate: ['m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z', 'm2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z', 'M7 21h10', 'M12 3v18', 'M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2'],
  risky: ['M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z'],
  notAdmitted: [CIRCLE, 'M8 12h8'],
  up: ['M7 7h10v10', 'M7 17 17 7'],
  down: ['m7 7 10 10', 'M17 7v10H7'],
  flat: ['M5 12h14'],
}

type Ctx = CanvasRenderingContext2D

function icon(ctx: Ctx, name: string, x: number, y: number, size: number, color: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size / 24, size / 24)
  ctx.strokeStyle = color
  ctx.lineWidth = 2
  ctx.lineCap = ctx.lineJoin = 'round'
  for (const d of ICONS[name] || []) ctx.stroke(new Path2D(d))
  ctx.restore()
}

function box(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2))
}

/** Writes a line, shortened to `max`, and returns its width. */
function write(ctx: Ctx, value: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left', max = Infinity) {
  ctx.font = font
  ctx.fillStyle = color
  ctx.textAlign = align
  // The thin space the site sets between Chinese and figures, which a canvas does not.
  let line = value.replace(/([0-9A-Za-z%])(?=[\u4e00-\u9fff])|([\u4e00-\u9fff])(?=[0-9A-Za-z])/g, '$&\u2009')
  while (line.length > 1 && ctx.measureText(line).width > max) line = `${line.replace(/…$/, '').slice(0, -1)}…`
  ctx.fillText(line, x, y)
  return ctx.measureText(line).width
}

/** The same drawing as components/ui/BrandMark.tsx. */
function brandMark(ctx: Ctx, t: Theme, x: number, y: number, size: number) {
  const fill = ctx.createLinearGradient(0, y, 0, y + size)
  fill.addColorStop(0, t.mark[0])
  fill.addColorStop(1, t.mark[1])
  box(ctx, x, y, size, size, size * 0.27)
  ctx.fillStyle = fill
  ctx.fill()
  ctx.save()
  ctx.translate(x + size / 2, y + size / 2)
  ctx.scale((size / 512) * 0.98, (size / 512) * 0.98)
  ctx.translate(-256, -255)
  ctx.lineJoin = 'round'
  ctx.lineWidth = 20
  for (const [d, color] of [['M256 106 430 193 256 280 82 193Z', '#fff'], ['M140 274 184 296V404H140ZM372 274 328 296V404H372Z', '#fff'], ['M234 321 256 332 278 321V404H234Z', '#5b8cff']]) {
    const path = new Path2D(d)
    ctx.fillStyle = ctx.strokeStyle = color
    ctx.fill(path)
    ctx.stroke(path)
  }
  ctx.restore()
}

function rule(ctx: Ctx, color: string, x1: number, y1: number, x2: number, y2: number, width = 1.5) {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.stroke()
}

/** Section edge: a full-width hairline with a node where it meets each rail. */
function divider(ctx: Ctx, t: Theme, y: number) {
  rule(ctx, t.line, 0, y, W, y)
  for (const x of [RAIL, W - RAIL]) {
    box(ctx, x - 6, y - 6, 12, 12, 3)
    ctx.fillStyle = t === THEMES.ink ? '#1b1b1f' : '#ffffff'
    ctx.fill()
    ctx.strokeStyle = t.node
    ctx.lineWidth = 1.5
    ctx.stroke()
  }
}

/** The home page's grid, faded towards its edges, behind the headline. */
function grid(ctx: Ctx, t: Theme, top: number, bottom: number) {
  const sheet = document.createElement('canvas')
  sheet.width = W
  sheet.height = Math.ceil(bottom - top)
  const g = sheet.getContext('2d')!
  for (let x = RAIL; x <= W - RAIL; x += 61.5) rule(g, t.line, x, 0, x, sheet.height)
  for (let y = sheet.height; y > 0; y -= 61.5) rule(g, t.line, RAIL, y, W - RAIL, y)
  const mask = g.createRadialGradient(W * 0.86, sheet.height * 0.5, 40, W * 0.86, sheet.height * 0.5, 560)
  mask.addColorStop(0, 'rgba(0,0,0,1)')
  mask.addColorStop(1, 'rgba(0,0,0,0)')
  g.globalCompositeOperation = 'destination-in'
  g.fillStyle = mask
  g.fillRect(0, 0, W, sheet.height)
  ctx.drawImage(sheet, 0, top)
}

function capsule(ctx: Ctx, t: Theme, right: number, middle: number, value: string) {
  ctx.font = text(26, 600)
  const w = ctx.measureText(value).width + 48
  const h = 52
  ctx.save()
  ctx.shadowColor = t.shade
  ctx.shadowBlur = 18
  ctx.shadowOffsetY = 5
  box(ctx, right - w, middle - h / 2, w, h, h / 2)
  ctx.fillStyle = t.surface
  ctx.fill()
  ctx.restore()
  box(ctx, right - w, middle - h / 2, w, h, h / 2)
  ctx.strokeStyle = t.line
  ctx.lineWidth = 1.5
  ctx.stroke()
  write(ctx, value, right - w / 2, middle + 9, text(26, 600), t.ink, 'center')
}

function drawChart(ctx: Ctx, t: Theme, chart: NonNullable<CardSpec['chart']>, top: number, bottom: number, zh: boolean) {
  const axis = niceRankAxis(chart.series.flatMap((s) => s.values.filter((v): v is number => v !== null)), 4)
  const [lo, hi] = axis.domain
  const left = LEFT + 92
  const y0 = top + 12
  const y1 = bottom - 48
  const yOf = (v: number) => y0 + ((v - lo) / Math.max(1, hi - lo)) * (y1 - y0)
  const n = chart.years.length
  const xOf = (i: number) => (n > 1 ? left + 24 + (i / (n - 1)) * (RIGHT - left - 48) : (left + RIGHT) / 2)
  for (const tick of axis.ticks) {
    rule(ctx, t.line, left, yOf(tick), RIGHT, yOf(tick))
    write(ctx, shortRank(tick, zh), left - 20, yOf(tick) + 8, text(22), t.ink3, 'right')
  }
  chart.years.forEach((year, i) => write(ctx, String(year), xOf(i), bottom, text(22), t.ink3, 'center'))
  chart.series.forEach((s, k) => {
    const color = t.series[k % t.series.length]
    ctx.strokeStyle = color
    ctx.lineWidth = 6
    ctx.lineCap = ctx.lineJoin = 'round'
    ctx.beginPath()
    let pen = false
    s.values.forEach((v, i) => {
      if (v !== null) {
        if (pen) ctx.lineTo(xOf(i), yOf(v))
        else ctx.moveTo(xOf(i), yOf(v))
      }
      pen = v !== null
    })
    ctx.stroke()
    s.values.forEach((v, i) => {
      if (v === null) return
      ctx.beginPath()
      ctx.arc(xOf(i), yOf(v), 8, 0, Math.PI * 2)
      ctx.fillStyle = t === THEMES.ink ? '#17171a' : '#ffffff'
      ctx.fill()
      ctx.lineWidth = 4.5
      ctx.stroke()
    })
  })
}

export async function renderCard(spec: CardSpec, theme: ThemeKey): Promise<HTMLCanvasElement> {
  const t: Theme = THEMES[theme]
  // A canvas does not wait for web fonts by itself.
  await Promise.all([document.fonts.load('400 100px "Cal Sans"', '0123'), document.fonts.load('600 30px "Geist Variable"', '0123')]).catch(() => {})
  const canvas = document.createElement('canvas')
  ;[canvas.width, canvas.height] = CARD_SIZE
  const ctx = canvas.getContext('2d')!
  ctx.scale(CARD_SIZE[0] / W, CARD_SIZE[1] / H)

  const bg = ctx.createLinearGradient(0, 0, 0, H)
  bg.addColorStop(0, t.bg[0])
  bg.addColorStop(1, t.bg[1])
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)

  // Heights: header and footer are fixed, rows take what they need, and the headline (or the chart)
  // has the rest, so a short list never leaves a hole.
  const HEADER = 124
  const FOOTER = 92
  const LIST_HEAD = 84
  const rows = spec.rows.slice(0, spec.chart ? 6 : 5)
  // Five or six compared: one line each, so the chart keeps its height.
  const compact = !!spec.chart && rows.length > 4
  const rowH = compact ? 62 : spec.chart ? 98 : 102
  const list = rows.length ? LIST_HEAD + rows.length * rowH + 12 : 0
  const stat = spec.stat ? 312 : 0
  const room = H - HEADER - FOOTER - list - stat
  const heroH = spec.chart ? 236 : room

  if (!spec.chart) grid(ctx, t, HEADER, HEADER + heroH)
  rule(ctx, t.line, RAIL, 0, RAIL, H)
  rule(ctx, t.line, W - RAIL, 0, W - RAIL, H)

  brandMark(ctx, t, LEFT, HEADER / 2 - 28, 56)
  write(ctx, spec.zh ? '上海高考志愿分析' : 'Shanghai Gaokao', LEFT + 74, HEADER / 2 + 11, text(30, 600), t.ink)
  if (spec.year) capsule(ctx, t, RIGHT, HEADER / 2, spec.year)
  divider(ctx, t, HEADER)

  // Headline, centred in its section.
  let size = spec.chart ? 80 : Math.min(208, heroH - 150)
  ctx.font = display(size, spec.hero)
  while (size > 56 && ctx.measureText(spec.hero).width > RIGHT - LEFT) ctx.font = display(--size, spec.hero)
  const block = 30 + 24 + size * 0.76 + 26 + 28
  let y = HEADER + (heroH - block) / 2 + 28
  write(ctx, spec.badge, LEFT, y, text(30, 500), t.ink2)
  y += 26 + size * 0.76
  write(ctx, spec.hero, LEFT - size * 0.03, y, display(size, spec.hero), t.hero)
  y += 26 + 28
  write(ctx, spec.heroSub, LEFT, y, text(26), t.ink3, 'left', RIGHT - LEFT)
  y = HEADER + heroH

  if (spec.stat) {
    divider(ctx, t, y)
    const { value, label, percent, percentLabel } = spec.stat
    const w = write(ctx, value, LEFT, y + 92, display(68, value), t.ink)
    write(ctx, label, LEFT + w + 18, y + 90, text(28), t.ink2, 'left', RIGHT - LEFT - w - 260)
    write(ctx, spec.zh ? `${percentLabel} ${Math.round(percent * 100)}%` : `${Math.round(percent * 100)}% ${percentLabel}`, RIGHT, y + 90, text(26, 500), t.ink2, 'right')

    const tiers = spec.tiers ?? []
    const total = Math.max(1, tiers.reduce((sum, x) => sum + x.count, 0))
    const parts = tiers.filter((x) => x.count > 0)
    // Every tier present keeps a visible sliver.
    const MIN = 14
    const GAP = 6
    const free = RIGHT - LEFT - GAP * Math.max(0, parts.length - 1) - MIN * parts.length
    let x = LEFT
    for (const part of parts) {
      const partW = MIN + (part.count / total) * free
      box(ctx, x, y + 122, partW, 14, 7)
      ctx.fillStyle = t.tiers[part.tier]
      ctx.fill()
      x += partW + GAP
    }

    const top = y + 168
    const cell = (W - RAIL * 2) / Math.max(1, tiers.length)
    rule(ctx, t.line, RAIL, top, W - RAIL, top)
    tiers.forEach((part, i) => {
      const at = RAIL + i * cell
      if (i) rule(ctx, t.line, at, top, at, y + stat)
      const from = i ? at + 36 : LEFT
      icon(ctx, part.tier, from, top + 31, 30, t.tiers[part.tier])
      write(ctx, part.label, from + 42, top + 56, text(28, 500), t.ink2)
      write(ctx, fmt(part.count), from, top + 117, display(46, '0'), t.ink)
    })
    y += stat
  }

  if (spec.chart) {
    divider(ctx, t, y)
    const chartH = room - heroH
    drawChart(ctx, t, spec.chart, y + 40, y + chartH - 32, spec.zh)
    y += chartH
  }

  if (rows.length) {
    divider(ctx, t, y)
    write(ctx, spec.listTitle, LEFT, y + 54, text(26, 500), t.ink3, 'left', RIGHT - LEFT)
    rows.forEach((row, i) => {
      const top = y + LIST_HEAD + i * rowH - 6
      const mid = top + rowH / 2
      if (i) rule(ctx, t.line, LEFT, top, RIGHT, top)
      let x = LEFT
      if (spec.chart) {
        ctx.beginPath()
        ctx.arc(x + 9, mid, 9, 0, Math.PI * 2)
        ctx.fillStyle = t.series[i % t.series.length]
        ctx.fill()
        x += 38
      }
      const two = !!row.sub && !compact
      write(ctx, row.title, x, two ? mid - 5 : mid + 11, text(compact ? 30 : 32, 600), t.ink, 'left', 600)
      if (row.sub && two) write(ctx, row.sub, x, mid + 30, text(23), t.ink3, 'left', 600)
      write(ctx, row.value, RIGHT, row.note && !compact ? mid - 4 : mid + 12, text(compact ? 30 : 34, 600), t.ink, 'right')
      if (row.note) {
        const color = row.tier ? t.tiers[row.tier] : row.trend === 'up' ? t.tiers.safe : row.trend === 'down' ? t.tiers.risky : t.ink3
        // (Beside the value, clear of the widest one, when there is one line.)
        const edge = compact ? RIGHT - 128 : RIGHT
        const base = compact ? mid + 11 : mid + 30
        const w = write(ctx, row.note, edge, base, text(23, 500), color, 'right')
        const mark = row.tier ?? row.trend
        if (mark) icon(ctx, mark, edge - w - 31, base - 20, 24, color)
      }
    })
  }

  divider(ctx, t, H - FOOTER)
  write(ctx, spec.footer, W / 2, H - FOOTER / 2 + 8, text(22), t.ink3, 'center', RIGHT - LEFT)
  return canvas
}
