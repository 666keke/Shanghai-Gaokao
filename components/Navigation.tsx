'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { BookOpenCheck, ClipboardList, GraduationCap, Home, Layers, LineChart, ListFilter, Trash2, X, type LucideIcon } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useCopy } from '../contexts/LanguageContext'
import { useCompareBasket } from '../contexts/CompareBasketContext'
import { usePlan } from '../contexts/PlanContext'
import { motionEase, motionTime } from '../lib/motion'
import { StateSlot } from './ui/Motion'
import LanguageSelector from './LanguageSelector'
import UniLogo from './ui/UniLogo'
import { useOpenProfile } from './UniversityProfile'

interface NavItem { href: string; zh: string; en: string; icon: LucideIcon }

const NAV: NavItem[] = [
  { href: '/', zh: '首页', en: 'Home', icon: Home },
  { href: '/lookup', zh: '位次查询', en: 'Lookup', icon: ListFilter },
  { href: '/trends', zh: '院校对比', en: 'Compare', icon: LineChart },
  { href: '/plan', zh: '志愿表', en: 'Plan', icon: ClipboardList },
  { href: '/admission', zh: '录取规则', en: 'Rules', icon: BookOpenCheck },
]

function useActive() {
  const pathname = usePathname() || '/'
  const clean = pathname.replace(/\/$/, '') || '/'
  return (href: string) => (href === '/' ? clean === '/' : clean.startsWith(href))
}

export default function Navigation() {
  const { c } = useCopy()
  const isActive = useActive()
  const reduced = useReducedMotion()
  const basket = useCompareBasket()
  const pathname = usePathname()
  const [basketOpen, setBasketOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const basketRef = useRef<HTMLDivElement>(null)

  // Hairline under the header once content scrolls beneath it, plus a 0–1 "squeeze" progress
  // over the first stretch of scroll. CSS uses --header-squeeze to compress the header on phones;
  // it only moves things with transforms and sticky offsets, so the page layout never shifts.
  useEffect(() => {
    const root = document.documentElement
    let frame = 0
    let last = -1
    const update = () => {
      frame = 0
      const y = Math.max(0, window.scrollY)
      setScrolled(y > 4)
      const progress = Math.round(Math.min(1, y / 56) * 100) / 100
      if (progress !== last) {
        last = progress
        root.style.setProperty('--header-squeeze', String(progress))
      }
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update) }
    update()
    window.addEventListener('scroll', schedule, { passive: true })
    return () => {
      window.removeEventListener('scroll', schedule)
      cancelAnimationFrame(frame)
      root.style.removeProperty('--header-squeeze')
    }
  }, [])

  useEffect(() => setBasketOpen(false), [pathname])

  useEffect(() => {
    if (!basketOpen) return
    const outside = (event: PointerEvent) => {
      if (!basketRef.current?.contains(event.target as Node)) setBasketOpen(false)
    }
    const escape = (event: KeyboardEvent) => event.key === 'Escape' && setBasketOpen(false)
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [basketOpen])

  return (
    <>
      <header className="site-header" data-scrolled={scrolled}>
        <div className="page-wrap site-header-row">
          <Link href="/" className="brand" aria-label={c('上海高考志愿分析 首页', 'Shanghai Gaokao home')}>
            <span className="brand-mark"><GraduationCap className="h-4 w-4" /></span>
            <span className="brand-name">{c('上海高考志愿分析', 'Shanghai Gaokao')}</span>
          </Link>

          <nav className="nav-desktop" aria-label={c('主导航', 'Main')}>
            {NAV.map((item) => {
              const active = isActive(item.href)
              const Icon = item.icon
              return (
                <Link key={item.href} href={item.href} className="nav-link" aria-current={active ? 'page' : undefined}>
                  {active && <motion.span layoutId="nav-pill" className="nav-pill" transition={{ duration: reduced ? 0 : motionTime.surface, ease: motionEase.travel }} />}
                  <Icon />
                  <span>{c(item.zh, item.en)}</span>
                  {item.href === '/plan' && <PlanCount />}
                </Link>
              )
            })}
          </nav>

          <div className="header-actions">
            <div className="relative" ref={basketRef}>
              <button
                type="button"
                className="btn btn-ghost"
                aria-expanded={basketOpen}
                aria-haspopup="dialog"
                onClick={() => setBasketOpen((open) => !open)}
                aria-label={c(`对比篮，${basket.totalItems} 项`, `Compare basket, ${basket.totalItems} items`)}
              >
                <Layers className="h-4 w-4" />
                <span className="hidden sm:inline">{c('对比篮', 'Basket')}</span>
                {basket.totalItems > 0 && <span className="count-badge"><StateSlot value={basket.totalItems} /></span>}
              </button>
              <AnimatePresence>{basketOpen && <BasketPanel onClose={() => setBasketOpen(false)} />}</AnimatePresence>
            </div>
            <LanguageSelector />
          </div>
        </div>
      </header>
      <TabBar />
    </>
  )
}

/** Number of 志愿 in the plan; pops whenever it changes so an add from any page lands somewhere visible. */
function PlanCount({ badge }: { badge?: boolean }) {
  const { c } = useCopy()
  const plan = usePlan()
  const reduced = useReducedMotion()
  const n = plan.hydrated ? plan.slots.length : 0
  if (!n) return null
  return (
    <motion.span
      key={n}
      className={badge ? 'count-badge' : 'nav-count'}
      initial={reduced ? false : { scale: 1.45 }}
      animate={{ scale: 1 }}
      transition={{ type: 'spring', stiffness: 520, damping: 18 }}
      aria-label={c(`${n} 个志愿`, `${n} choices`)}
    >
      {n}
    </motion.span>
  )
}

function TabBar() {
  const { c } = useCopy()
  const isActive = useActive()
  const reduced = useReducedMotion()
  const basket = useCompareBasket()
  return (
    <nav className="tabbar" aria-label={c('快捷导航', 'Quick navigation')}>
      {NAV.map((item) => {
        const active = isActive(item.href)
        const Icon = item.icon
        return (
          <Link key={item.href} href={item.href} className="tab" aria-current={active ? 'page' : undefined}>
            <span className="tab-icon">
              {active && <motion.span layoutId="tab-pill" className="tab-pill" transition={{ duration: reduced ? 0 : motionTime.surface, ease: motionEase.travel }} />}
              <Icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.8} />
              {item.href === '/trends' && basket.totalItems > 0 && <span className="count-badge">{basket.totalItems}</span>}
              {item.href === '/plan' && <PlanCount badge />}
            </span>
            <span>{c(item.zh, item.en)}</span>
          </Link>
        )
      })}
    </nav>
  )
}

function BasketPanel({ onClose }: { onClose: () => void }) {
  const { c } = useCopy()
  const reduced = useReducedMotion()
  const basket = useCompareBasket()
  const openProfile = useOpenProfile()
  const hasItems = basket.totalItems > 0

  return (
    <motion.div
      role="dialog"
      aria-label={c('对比篮', 'Compare basket')}
      initial={reduced ? false : { opacity: 0, y: -6, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: reduced ? 0 : -4 }}
      transition={{ duration: reduced ? 0 : motionTime.feedback, ease: motionEase.arrive }}
      className="popover right-0 top-[calc(100%+8px)] w-[min(360px,calc(100vw-32px))] origin-top-right p-2"
    >
      <div className="flex items-start justify-between gap-3 px-2 pb-2 pt-1">
        <div>
          <h2 className="text-sm font-semibold">{c('对比篮', 'Compare basket')}</h2>
          <p className="hint">{c('院校、专业组各最多 6 个', 'Up to 6 universities and 6 groups')}</p>
        </div>
        {hasItems && (
          <button type="button" onClick={basket.clearBasket} className="btn btn-ghost btn-sm" aria-label={c('清空对比篮', 'Clear basket')}>
            <Trash2 className="h-3.5 w-3.5" />{c('清空', 'Clear')}
          </button>
        )}
      </div>

      {hasItems ? (
        <div className="grid gap-2">
          <BasketSection title={c('院校', 'Universities')} items={basket.universities} onRemove={basket.removeUniversity} onOpen={(n) => { onClose(); openProfile(n) }} logo />
          <BasketSection title={c('专业组', 'Major groups')} items={basket.majorGroups} onRemove={basket.removeMajorGroup} onOpen={(n) => { onClose(); openProfile(n.replace(/\(.*\)$/, ''), n) }} />
          <Link href={basket.universities.length === 0 ? '/trends#major-groups' : '/trends'} className="btn btn-primary m-1">
            {c('打开对比', 'Open comparison')}
          </Link>
        </div>
      ) : (
        <p className="m-1 rounded-[var(--r)] border border-dashed border-line-strong bg-paper p-4 text-[13px] text-ink-2">
          {c('在查询结果、院校档案或对比页点击“对比”，候选项会保存在这里。', 'Use “Compare” on results, profiles or the compare page to collect candidates here.')}
        </p>
      )}
    </motion.div>
  )
}

function BasketSection({ title, items, onRemove, onOpen, logo }: { title: string; items: string[]; onRemove: (item: string) => void; onOpen: (item: string) => void; logo?: boolean }) {
  const { c } = useCopy()
  if (items.length === 0) return null
  return (
    <div>
      <div className="px-2 pb-1 text-[11px] font-semibold text-ink-3">{title} · {items.length}</div>
      <ul>
        {items.map((item) => (
          <li key={item} className="flex items-center gap-2 rounded-[var(--r-sm)] px-2 hover:bg-sunk">
            {logo && <UniLogo name={item} size={22} />}
            <button type="button" className="min-h-[38px] flex-1 truncate text-left text-sm font-medium" onClick={() => onOpen(item)}>{item}</button>
            <button type="button" onClick={() => onRemove(item)} className="icon-btn h-8 w-8" aria-label={`${c('移除', 'Remove')} ${item}`}>
              <X className="h-3.5 w-3.5" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function SiteFooter() {
  const { c } = useCopy()
  return (
    <footer className="site-footer">
      <div className="page-wrap site-footer-row">
        <span className="brand">
          <span className="brand-mark"><GraduationCap className="h-3.5 w-3.5" /></span>
          <span className="brand-name">{c('上海高考志愿分析', 'Shanghai Gaokao')}</span>
        </span>
        <div>
          <p>{c('数据来自上海本科普通批历年公开投档资料，可能存在错误或延迟，仅供参考，不构成填报建议。', 'Compiled from public Shanghai undergraduate-batch admission records. May contain errors; for reference only.')}</p>
          <p>
            {c('填报前请以', 'Always verify with the')}{' '}
            <a href="https://www.shmeea.edu.cn/" target="_blank" rel="noreferrer">{c('上海市教育考试院', 'Shanghai Municipal Education Examinations Authority')}</a>
            {c(' 公布的招生计划和高校招生章程为准。', ' and university brochures before applying.')}
          </p>
        </div>
      </div>
    </footer>
  )
}
