'use client'

import { useLayoutEffect } from 'react'
import { setGlassTempo } from '@/components/liquid-glass'
import { ARRIVE } from '@/components/liquid-glass/glass-toast'
import { SPRINGS, getGlassEngine, type GlassLens } from '@/components/liquid-glass/engine'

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

function lighten(lens: GlassLens): GlassLens {
  const [r, g, b] = lens.color
  if (0.2126 * r + 0.7152 * g + 0.0722 * b < 0.8) return lens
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

// At import, so it is in place before any glass on the page mounts (in effects) and joins the engine.
Object.assign(SPRINGS, PACE)
Object.assign(ARRIVE, { from: 0.9, stiffness: 800, damping: 40 })
const engine = getGlassEngine() as (ReturnType<typeof getGlassEngine> & { lightened?: boolean }) | null
if (engine && !engine.lightened) {
  engine.lightened = true
  const add = engine.add
  engine.add = (view) => {
    const lens = view.lens
    view.lens = (refresh) => {
      const shape = lens(refresh)
      return shape && lighten(shape)
    }
    add(view)
  }
}

export default function GlassSetup() {
  useLayoutEffect(() => setGlassTempo('quick'), [])
  return null
}
