'use client'

import { useLayoutEffect } from 'react'
import { setGlassTempo } from '@/components/liquid-glass'
import { ARRIVE } from '@/components/liquid-glass/glass-toast'
import { MIRROR, SPRINGS, getGlassEngine, type GlassLens, type GlassView } from '@/components/liquid-glass/engine'

/**
 * How the kit's glass behaves on this site, in one place, so its own files stay as published.
 *
 * Pace: the kit's `quick` tempo covers menus, selects and changing labels. The springs behind the
 * travelling lens, hover, press and the clear droplet have no tempo, so they are tightened here.
 */
const PACE: Partial<Record<keyof typeof SPRINGS, { omega: number; zeta: number }>> = {
  slide: { omega: 27, zeta: 0.8 },
  press: { omega: 30, zeta: 0.7 },
  hoverX: { omega: 28, zeta: 0.6 },
  hoverY: { omega: 23, zeta: 0.55 },
  dropletOut: { omega: 17, zeta: 0.8 },
  dropletIn: { omega: 28, zeta: 0.85 },
}

/**
 * Shading: the kit shades glass for imagery behind it. On this near-white page the same shading
 * turns uncoloured glass grey, so light glass keeps its rim, bend and highlights with only a trace
 * of inner shade. Coloured and dark glass (the ink buttons) is left as it is. The select and the
 * menu triggers take no `optics`, which is why this is set on the engine rather than per component.
 */
const LIGHT_GLASS = { inner: 0.16, reflection: 0.22, caustic: 0.2, shadow: 0.07 }

/**
 * The kit draws a field and a button by two recipes: a field has a dark hairline on its edge, a
 * softer rim light and a shadow from the edge out; a button has no line, a bright rim that mirrors its
 * neighbours and a shadow set lower. Side by side in a query row they look like two materials, so light
 * buttons, selects and menu triggers take the field's: glass-input.tsx's edge, tint and frost, and the shadow of
 * FIELD_SHADOW, which our fields use too (components/ui/Fields.tsx).
 */
// (No softer than the kit's: a button's canvas has room for that much, and would cut more off square.)
export const FIELD_SHADOW = { shadow: 0.6, shadowSoftness: 1, shadowOffset: 0.7 }
/**
 * What the rim reflects of its neighbours, in full on every light control. The kit spreads that
 * picture over more than half the glass, where a black button beside a white one reads as a grey
 * smudge; kept close to the rim it reads as a reflection. A new picture
 * fades in over `fade` ms, as long as the kit leaves between two (AROUND_EVERY), so the rim glides
 * from each to the next while something beside it moves. Shorter, it visibly steps.
 */
export const FIELD_MIRROR = 1
const REFLECTION = { depth: 0.3, fall: 1.3, soft: 0.6, dim: 0.6, fade: 400 }

/** When the page last scrolled: reflections are not hurried then (see `prompt`). */
let scrolledAt = -Infinity

/**
 * The kit holds a new reflection back while any glass on the page still moves, up to 2 s. Marked
 * `live`, it is taken as soon as the surroundings change. Not during a scroll, where that would
 * mean picturing the page again and again.
 */
function prompt(lens: GlassLens, view: GlassView): GlassLens['reflection'] {
  const { reflection } = lens
  return reflection && {
    ...reflection,
    live: reflection.live || performance.now() - scrolledAt > 200,
    paint: (around, reach) => {
      // The engine reads the fade right after this picture, so it can be this glass's own.
      const now = performance.now()
      const since = shownAt.get(view) ?? now
      shownAt.set(view, since)
      MIRROR.fade = now - since < ARRIVING ? 0 : REFLECTION.fade
      reflection.paint(around, reach)
    },
  }
}

/**
 * When each glass took its first picture since it came into view. For a moment after that its
 * neighbours are still arriving too (fonts, other glass): what it reflects then is its first
 * look and is there at once. Only what changes later fades.
 */
const ARRIVING = 1200
const shownAt = new WeakMap<GlassView, number>()
const FIELD_EDGE = { alpha: 0.13, width: 0.85, rim: 0.75 }

/**
 * What fields and light buttons let through: how much white covers the page behind, and how far it is
 * blurred (px). GlassInput's own 0.74 and 3.5 are for photographs: here what lies behind is hairlines,
 * which that much blur wipes out, leaving the glass looking solid.
 */
export const FIELD_TINT = 0.12
export const FIELD_BLUR = 0.5
/**
 * In a dialog a control's glass pictures the page itself, not the frosted pane between them, so
 * sharp page text would show behind its words: there it is nearly covered.
 */
const IN_DIALOG = { frost: 0.94, blur: 3.5 }
const FIELD_SATURATION = 2

function likeField(lens: GlassLens, view: GlassView): GlassLens {
  // Surfaces that open have a line of their own (`border`), fields already have theirs (`outline`).
  const host = view.canvas.parentElement
  const isField = !!lens.outline
  if (!host || !(isField || host.matches('button, a'))) return lens
  const inDialog = !!host.parentElement?.closest('[role=dialog], [role=alertdialog]')
  if (isField) return inDialog && lens.refraction ? { ...lens, reflection: prompt(lens, view), refraction: { ...lens.refraction, ...IN_DIALOG } } : { ...lens, reflection: prompt(lens, view) }
  return {
    ...lens,
    // A control that is opening hands its look over to its surface: `strength` runs out as it does.
    outline: { color: [0, 0, 0], alpha: FIELD_EDGE.alpha * Math.min(1, lens.strength), width: FIELD_EDGE.width },
    shadow: lens.shadow * FIELD_SHADOW.shadow,
    shadowOffset: lens.shadowOffset * FIELD_SHADOW.shadowOffset,
    shadowFlush: true,
    reflection: prompt(lens, view),
    tune: { ...lens.tune, rim: FIELD_EDGE.rim, mirror: FIELD_MIRROR, saturation: FIELD_SATURATION },
    refraction: lens.refraction && { ...lens.refraction, ...(inDialog ? IN_DIALOG : { frost: FIELD_TINT, blur: FIELD_BLUR }), blurMix: 1 },
  }
}

function lighten(source: GlassLens, view: GlassView): GlassLens {
  const [r, g, b] = source.color
  if (0.2126 * r + 0.7152 * g + 0.0722 * b < 0.8) return source
  const lens = likeField(source, view)
  const { tune } = lens
  return {
    ...lens,
    shadow: Math.min(lens.shadow, LIGHT_GLASS.shadow),
    tune: {
      ...tune,
      inner: Math.min(tune?.inner ?? 1, LIGHT_GLASS.inner),
      reflection: Math.min(tune?.reflection ?? 1, LIGHT_GLASS.reflection),
      caustic: Math.min(tune?.caustic ?? 1, LIGHT_GLASS.caustic),
    },
  }
}

/**
 * Glass that sits on a plain bar of its own (位次查询's sticky query bar) has the same blank paper behind
 * it however far the page scrolls. The kit would picture the page under it on every frame of a
 * scroll; here it keeps the picture it has and takes one more when the scroll has ended.
 */
const PLAIN = '.query-bar'
const SCROLLING = 160
const pictured = new WeakMap<GlassView, string>()
const waiting = new Set<GlassView>()
let resting = 0

function settle(wake: () => void) {
  const left = SCROLLING - (performance.now() - scrolledAt)
  if (left > 0) {
    resting = window.setTimeout(() => settle(wake), left + 10)
    return
  }
  resting = 0
  for (const view of waiting) view.repaint = true
  waiting.clear()
  wake()
}

function restful(lens: GlassLens, view: GlassView, wake: () => void): GlassLens {
  const { refraction } = lens
  // (A painter with a front layer draws its own words too: not one of these.)
  if (!refraction || refraction.paint.length > 1 || !view.canvas.parentElement?.closest(PLAIN)) return lens
  const { paint } = refraction
  return {
    ...lens,
    refraction: {
      ...refraction,
      paint: (back: CanvasRenderingContext2D) => {
        const size = `${view.canvas.width}:${view.canvas.height}`
        if (pictured.get(view) === size && performance.now() - scrolledAt < SCROLLING) {
          waiting.add(view)
          if (!resting) resting = window.setTimeout(() => settle(wake), SCROLLING)
          return false
        }
        pictured.set(view, size)
        return (paint as (back: CanvasRenderingContext2D) => void | boolean)(back)
      },
    },
  }
}

/**
 * A rim is only redrawn with its own glass, so on its own it keeps reflecting a neighbour as it
 * was. Here glass is told (`around`) when something within its rim's reach changes: other glass
 * that moves, an element that changes, a colour transition. The engine then pictures it again.
 */
const REACH = 96
const TELL_EVERY = 100
const views = new Set<GlassView>()
const changes = new Set<Element>()
let telling = 0

function changed(el: Element | null, wake: () => void) {
  if (!el) return
  changes.add(el)
  if (!telling) telling = window.setTimeout(() => tell(wake), 0)
}

function tell(wake: () => void) {
  // While the page scrolls the surroundings ride along: what changed is told once it rests.
  if (performance.now() - scrolledAt < 200) {
    telling = window.setTimeout(() => tell(wake), 200)
    return
  }
  const boxes = [...changes].filter((el) => el.isConnected).map((el) => ({ el, box: el.getBoundingClientRect() }))
  changes.clear()
  // Changes that come in while this runs its course are told together, next time round.
  telling = window.setTimeout(() => {
    telling = 0
    if (changes.size) tell(wake)
  }, TELL_EVERY)
  let any = false
  for (const view of views) {
    if (!view.visible || view.around) continue
    const host = view.canvas.parentElement
    if (!host) continue
    const at = host.getBoundingClientRect()
    const near = boxes.some(({ el, box }) => !host.contains(el) && box.width > 0 && box.right > at.left - REACH && box.left < at.right + REACH && box.bottom > at.top - REACH && box.top < at.bottom + REACH)
    if (!near) continue
    view.around = 'changed'
    any = true
  }
  if (any) wake()
}

function watchSurroundings(wake: () => void) {
  const watch = new MutationObserver((records) => {
    for (const { target } of records) {
      const el = target instanceof Element ? target : target.parentElement
      if (el && !(el instanceof HTMLCanvasElement)) changed(el, wake)
    }
  })
  watch.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'src', 'aria-pressed', 'aria-selected', 'data-state'] })
  for (const type of ['transitionrun', 'transitionend', 'animationend', 'load'] as const) {
    document.addEventListener(type, (e) => changed(e.target instanceof Element ? e.target : null, wake), { passive: true, capture: true })
  }
}

// At import, so it is in place before any glass on the page mounts (in effects) and joins the engine.
Object.assign(SPRINGS, PACE)
Object.assign(MIRROR, REFLECTION)
Object.assign(ARRIVE, { from: 0.9, stiffness: 800, damping: 40 })
const engine = getGlassEngine() as (ReturnType<typeof getGlassEngine> & { lightened?: boolean }) | null
if (engine && !engine.lightened) {
  engine.lightened = true
  window.addEventListener('scroll', () => { scrolledAt = performance.now() }, { passive: true, capture: true })
  watchSurroundings(() => engine.wake())
  const add = engine.add
  const remove = engine.remove
  engine.remove = (view) => {
    views.delete(view)
    waiting.delete(view)
    pictured.delete(view)
    remove(view)
  }
  engine.add = (view) => {
    const lens = view.lens
    view.lens = (refresh) => {
      const shape = lens(refresh)
      return shape && restful(lighten(shape, view), view, () => engine.wake())
    }
    const step = view.step
    let moving = false
    view.step = (dt, still) => {
      const moves = step(dt, still)
      if (!view.visible) shownAt.delete(view)
      // (Also on the frame it comes to rest: that is how its neighbours keep it.)
      if (moves || moving) changed(view.canvas.parentElement, () => engine.wake())
      moving = moves
      return moves
    }
    views.add(view)
    add(view)
  }
}

export default function GlassSetup() {
  useLayoutEffect(() => setGlassTempo('quick'), [])
  return null
}
