'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { BookOpenCheck, ClipboardList, GraduationCap, Home, LineChart, ListFilter, type LucideIcon } from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { useCopy } from '../contexts/LanguageContext'
import { usePlan } from '../contexts/PlanContext'
import { useCompareBasket } from '../contexts/CompareBasketContext'
import { motionEase, motionTime } from '../lib/motion'
import LanguageSelector from './LanguageSelector'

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
  const [scrolled, setScrolled] = useState(false)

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
                  <ItemCount href={item.href} />
                </Link>
              )
            })}
          </nav>

          <div className="header-actions">
            <LanguageSelector />
          </div>
        </div>
      </header>
      <TabBar />
    </>
  )
}

/** A count that pops whenever it changes, so an add from any page lands somewhere visible. */
function NavCount({ n, label, badge }: { n: number; label: string; badge?: boolean }) {
  const reduced = useReducedMotion()
  if (!n) return null
  return (
    <motion.span
      key={n}
      className={badge ? 'count-badge' : 'nav-count'}
      initial={reduced ? false : { scale: 1.45 }}
      animate={{ scale: 1 }}
      transition={{ type: 'spring', stiffness: 520, damping: 18 }}
      aria-label={label}
    >
      {n}
    </motion.span>
  )
}

/** 志愿 in the plan, or items waiting on the compare page. */
function ItemCount({ href, badge }: { href: string; badge?: boolean }) {
  const { c } = useCopy()
  const plan = usePlan()
  const compare = useCompareBasket()
  if (href === '/plan') {
    const n = plan.hydrated ? plan.slots.length : 0
    return <NavCount n={n} badge={badge} label={c(`${n} 个志愿`, `${n} choices`)} />
  }
  if (href === '/trends') {
    const n = compare.hasHydrated ? compare.totalItems : 0
    return <NavCount n={n} badge={badge} label={c(`${n} 项对比`, `${n} compared`)} />
  }
  return null
}

function TabBar() {
  const { c } = useCopy()
  const isActive = useActive()
  const reduced = useReducedMotion()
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
              <ItemCount href={item.href} badge />
            </span>
            <span>{c(item.zh, item.en)}</span>
          </Link>
        )
      })}
    </nav>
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
