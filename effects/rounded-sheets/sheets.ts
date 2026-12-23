import { clamp, listener, Spring } from '../../src/kit'

const BACK = 0.06   // how much a covered sheet shrinks
const RISE = 0.04   // how far it is pushed up, as a share of its height

/**
 * Sheets that slide over each other. The sliding itself is plain `position: sticky`, so it is as
 * smooth as scrolling. This only pushes the covered sheet back: `next` tells how much is covered.
 */
export function recede(under: HTMLElement, next: HTMLElement, scroller: HTMLElement | Window = window) {
  const { on, off } = listener()
  let raf = 0, was = -1
  const draw = () => {
    raf = 0
    const H = innerHeight, box = scroller instanceof Window ? { top: 0, height: H } : scroller.getBoundingClientRect()
    const p = clamp(1 - (next.getBoundingClientRect().top - box.top) / box.height)
    if (p === was) return
    was = p
    under.style.transform = p ? `translate3d(0,${(-p * RISE * box.height).toFixed(2)}px,0) scale(${(1 - p * BACK).toFixed(5)})` : ''
  }
  const ask = () => { raf ||= requestAnimationFrame(draw) }
  on(scroller, 'scroll', ask, { passive: true })
  on(window, 'resize', ask)
  draw()
  return () => { off(); cancelAnimationFrame(raf); under.style.transform = '' }
}

/** One value, 0 = below the screen, 1 = up, driven by a spring. Turn it round whenever you like. */
export function slideSheet(draw: (p: number) => void, done: (p: 0 | 1) => void, start: 0 | 1 = 0, rate = 9) {
  const s = new Spring(start, rate)
  let raf = 0, last = 0
  const frame = (now: number) => {
    const dt = Math.min((now - last) / 1000, 1 / 30)
    last = now
    s.step(dt)
    const end = Math.abs(s.x - s.goal) < 6e-4 && Math.abs(s.v) < 1e-2
    if (end) { s.x = s.goal; s.v = 0 }
    draw(s.x)
    raf = end ? 0 : requestAnimationFrame(frame)
    if (end) done(s.goal as 0 | 1)
  }
  draw(start)
  return {
    go(goal: 0 | 1) { s.goal = goal; if (!raf) { last = performance.now() - 16; raf = requestAnimationFrame(frame) } },
    stop() { cancelAnimationFrame(raf); raf = 0 },
  }
}
