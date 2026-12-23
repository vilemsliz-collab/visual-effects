import { calm, clamp, Spring } from '../../src/kit'

const TALL = 15, WIDE = 11 // rates: it first grows up, then out

/**
 * A pill that grows into a panel. `plate` is the coloured ground, laid out at the size of the
 * open panel and scaled down to the pill, so nothing is laid out again while it moves.
 * `panel` is the content: it fades in once there is room for it.
 * The corner is recalculated against the scale, so it stays round.
 */
export function growPill(plate: HTMLElement, panel: HTMLElement, pill: HTMLElement, radius: { pill: number; panel: number }, /** transform-origin: the corner or side the pill sits at */ origin = '50% 100%') {
  const w = new Spring(0, WIDE), h = new Spring(0, TALL)
  const parts = [...panel.children] as HTMLElement[]
  let raf = 0, last = 0, sx = 1, sy = 1, pw = 1, ph = 1

  const draw = () => {
    const x = sx + (1 - sx) * w.x, y = sy + (1 - sy) * h.x
    const r = radius.pill + (radius.panel - radius.pill) * h.x
    plate.style.transform = `scale(${x.toFixed(5)},${y.toFixed(5)})`
    plate.style.borderRadius = `${(r / x).toFixed(2)}px / ${(r / y).toFixed(2)}px`
    const p = Math.min(w.x, h.x)
    parts.forEach((el, i) => {
      const t = clamp((p - 0.72 - i * 0.03) / 0.18)
      el.style.opacity = t.toFixed(3)
      el.style.transform = `translate3d(0,${((1 - t) * 14 * (origin.endsWith('100%') ? 1 : -1)).toFixed(2)}px,0)`
    })
    panel.style.visibility = p > 0.7 ? 'visible' : 'hidden'
  }
  const frame = (now: number) => {
    const dt = Math.min((now - last) / 1000, 1 / 30)
    last = now
    w.step(dt); h.step(dt)
    const done = w.still && h.still
    if (done) { w.x = w.goal; h.x = h.goal }
    draw()
    raf = done ? 0 : requestAnimationFrame(frame)
  }
  const measure = () => {
    pw = plate.offsetWidth; ph = plate.offsetHeight
    sx = pill.offsetWidth / pw; sy = pill.offsetHeight / ph
    draw()
  }
  const ro = new ResizeObserver(measure)
  ro.observe(plate); ro.observe(pill)
  plate.style.transformOrigin = origin
  measure()
  // The page may keep the unfolded ground hidden until now.
  plate.dataset.ready = ''

  return {
    /** Can be called at any moment: it carries on from its place and speed. */
    set(open: boolean) {
      w.goal = h.goal = open ? 1 : 0
      if (calm()) { w.x = h.x = w.goal; w.v = h.v = 0; draw(); return }
      // Closing goes the other way round: first in, then down.
      w.rate = open ? WIDE : TALL; h.rate = open ? TALL : WIDE
      if (!raf) { last = performance.now() - 16; raf = requestAnimationFrame(frame) }
    },
    stop() { ro.disconnect(); cancelAnimationFrame(raf); delete plate.dataset.ready },
  }
}
