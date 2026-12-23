'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState, type MouseEvent } from 'react'
import { BookOpenCheck, ClipboardList, Home, LineChart, ListFilter, type LucideIcon } from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { useCopy } from '../contexts/LanguageContext'
import { usePlan } from '../contexts/PlanContext'
import { useCompareBasket } from '../contexts/CompareBasketContext'
import { GlassLayer, GlassLens } from '@/components/liquid-glass'
import LanguageSelector from './LanguageSelector'
import BrandMark from './ui/BrandMark'
import { Divider } from './ui/Frame'

interface NavItem { href: string; zh: string; en: string; icon: LucideIcon }

const NAV: NavItem[] = [
  { href: '/', zh: '首页', en: 'Home', icon: Home },
  { href: '/lookup', zh: '位次查询', en: 'Lookup', icon: ListFilter },
  { href: '/trends', zh: '院校对比', en: 'Compare', icon: LineChart },
  { href: '/plan', zh: '志愿表', en: 'Plan', icon: ClipboardList },
  { href: '/admission', zh: '录取规则', en: 'Rules', icon: BookOpenCheck },
]

/**
 * The current section, moved the moment a link is pressed: the lens sets off with the press
 * instead of waiting for the page to load.
 */
function useSection() {
  const pathname = usePathname() || '/'
  const clean = pathname.replace(/\/$/, '') || '/'
  const current = NAV.find((item) => (item.href === '/' ? clean === '/' : clean.startsWith(item.href)))?.href ?? null
  const [pending, setPending] = useState<string | null>(null)
  useEffect(() => setPending(null), [pathname])
  useEffect(() => {
    if (!pending) return
    const timer = setTimeout(() => setPending(null), 4000)
    return () => clearTimeout(timer)
  }, [pending])
  const press = (event: MouseEvent, href: string) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    setPending(href === current ? null : href)
  }
  return { section: pending ?? current, press }
}

export default function Navigation() {
  const { c } = useCopy()

  const pathname = usePathname()
  const { section } = useSection()
  const [scrolled, setScrolled] = useState(false)
  const [titled, setTitled] = useState(false)
  const page = NAV.find((item) => item.href === section && item.href !== '/')

  // Phones and tablets: the bar is plain at the top of a page, gains its hairline once something
  // scrolls under it, and takes over the page's title when the heading itself has gone.
  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      setScrolled(window.scrollY > 4)
      const heading = document.querySelector('main h1')
      const bar = document.querySelector('.site-header')
      setTitled(!!heading && !!bar && window.scrollY > 4 && heading.getBoundingClientRect().bottom < bar.getBoundingClientRect().bottom)
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update) }
    schedule()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      cancelAnimationFrame(frame)
    }
  }, [pathname])
  const showTitle = titled && !!page
  const toTop = () => window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })

  return (
    <>
      <header className="site-header" data-scrolled={scrolled || undefined} data-past={titled || undefined} data-titled={showTitle || undefined}>
        <div className="header-blur" aria-hidden="true"><i /><i /><i /><i /></div>
        <div className="frame">
        <div className="page-wrap site-header-row">
          <Link href="/" className="brand" aria-label={c('上海高考志愿分析 首页', 'Shanghai Gaokao home')}>
            <span className="brand-mark"><BrandMark /></span>
            <span className="brand-name">{c('上海高考志愿分析', 'Shanghai Gaokao')}</span>
          </Link>
          {page && (
            <button type="button" className="header-title" tabIndex={showTitle ? 0 : -1} aria-hidden={!showTitle} aria-label={c(`${page.zh}，回到顶部`, `${page.en}, back to top`)} onClick={toTop}>{c(page.zh, page.en)}</button>
          )}

          <NavBar className="nav-desktop" label={c('主导航', 'Main')} />

          <div className="header-actions">
            <LanguageSelector />
          </div>
        </div>
        <Divider />
        </div>
      </header>
      <NavBar mobile className="tabbar" label={c('快捷导航', 'Quick navigation')} />
    </>
  )
}

/** A count that pops whenever it changes, so an add from any page lands somewhere visible. */
function NavCount({ n, badge }: { n: number; badge?: boolean }) {
  const reduced = useReducedMotion()
  return (
    <motion.span
      key={n}
      className={badge ? 'count-badge' : 'nav-count'}
      initial={reduced ? false : { scale: 1.45 }}
      animate={{ scale: 1 }}
      transition={{ type: 'spring', stiffness: 520, damping: 18 }}
    >
      {n}
    </motion.span>
  )
}

/** 志愿 in the plan, or items waiting on the compare page. */
function useCounts() {
  const { c } = useCopy()
  const plan = usePlan()
  const compare = useCompareBasket()
  return (href: string): { n: number; label: string } | null => {
    if (href === '/plan' && plan.hydrated && plan.slots.length) return { n: plan.slots.length, label: c(`${plan.slots.length} 个志愿`, `${plan.slots.length} choices`) }
    if (href === '/trends' && compare.hasHydrated && compare.totalItems) return { n: compare.totalItems, label: c(`${compare.totalItems} 项对比`, `${compare.totalItems} compared`) }
    return null
  }
}

/**
 * The site's tabs: a capsule of glass with the kit's lens travelling between its links. On phones
 * the capsule floats over the page and frosts it; in the header it is
 * more covered, as it pictures the page itself and not the header's blur between them. Press and
 * drag along it to choose, as on any of the kit's tabs.
 *
 * GlassLens finds its options by role. These are links, so the role sits on a hidden face inside
 * each link: the lens works on the faces, and assistive tech gets ordinary links with a current page.
 */
function NavBar({ mobile = false, className, label }: { mobile?: boolean; className: string; label: string }) {
  const { c } = useCopy()
  const { section, press } = useSection()
  const count = useCounts()
  return (
    <nav className={className} aria-label={label} data-glass-host="">
      {mobile
        ? <GlassLayer swell={false} pull={false} tint={0.5} blur={7} optics={{ saturation: 1.5, outlineAlpha: 0.08 }} />
        : <GlassLayer swell={false} pull={false} tint={0.8} blur={7} optics={{ saturation: 2, outlineAlpha: 0.1, outlineWidth: 0.85 }} />}
      <div className="nav-track" data-glass-host="">
        <GlassLens value={section} orientation="horizontal" />
        {NAV.map((item) => {
          const active = item.href === section
          const Icon = item.icon
          const name = c(item.zh, item.en)
          const n = count(item.href)
          return (
            <Link key={item.href} href={item.href} draggable={false} className="nav-item" aria-label={n ? `${name}, ${n.label}` : name} aria-current={active ? 'page' : undefined} onClick={(event) => press(event, item.href)}>
              <span role="tab" aria-hidden="true" className="nav-face" data-on={active || undefined}>
                {active && <span data-glass-highlight="" className="nav-pill" />}
                <span className="nav-icon"><Icon strokeWidth={mobile && active ? 2.2 : 1.9} /></span>
                <span className="nav-text">{name}</span>
                {n && <NavCount n={n.n} badge={mobile} />}
              </span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}

export function SiteFooter() {
  const { c } = useCopy()
  return (
    <footer className="site-footer">
      <div className="page-wrap site-footer-row">
        <span className="brand">
          <span className="brand-mark"><BrandMark /></span>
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
