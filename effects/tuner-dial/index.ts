import type { Mount } from '../../src/types'
import { calm, clamp, listener, loop, style } from '../../src/kit'

const STATIONS = [{ at: 0, name: 'First' }, { at: 9, name: 'Second' }, { at: 14, name: 'Third' }, { at: 19, name: 'Fourth' }]
const LAST = 19, FINE = 5          // main ticks 0..19, five fine steps between two of them
const CATCH = 0.7, CATCH_STATION = 0.95 // how firmly a tick holds the needle while dragging, 0..1
const STIFF = 260, DAMP = 23       // needle spring: a small overshoot, then still (damping ratio 0.71)
const FLING = 0.16                 // seconds of the release speed added to where it lands
const SWELL = 70                   // reach of the swell around the needle, px
const TALL = 132                   // height of the scale, px
const REST = 20, GROW = 46         // tick height at rest and what the needle adds, px

const isStation = (k: number) => STATIONS.some(s => s.at === k)

/** The finger moves freely, the needle sticks near each tick. Monotone, so it never jumps back. */
const detent = (p: number) => {
  const k = Math.round(p), f = p - k, hold = isStation(k) ? CATCH_STATION : CATCH
  return k + f - (hold * Math.sin(2 * Math.PI * f)) / (2 * Math.PI)
}
/** Where a throw ends: the nearest tick, or a station when one is close. */
const settle = (p: number) => {
  const near = STATIONS.find(s => Math.abs(s.at - p) < 0.9)
  return clamp(near ? near.at : Math.round(p), 0, LAST)
}

const mount: Mount = el => {
  const unstyle = style(el, `
    & { background: #1a1c18; display: grid; place-content: center; touch-action: none; user-select: none; font: 500 17px/24px ui-sans-serif, system-ui, sans-serif; }
    & .dial { position: relative; width: min(1100px, 88cqw, 88vw); height: ${TALL + 40}px; cursor: grab; }
    & .dial:active { cursor: grabbing; }
    & canvas { position: absolute; inset: 32px 0 0; width: 100%; height: ${TALL}px; pointer-events: none; }
    & button { position: absolute; top: 0; left: 0; color: #9da092; white-space: nowrap; }
    & button[data-on] { color: #ecebdf; }`)
  const dial = document.createElement('div'); dial.className = 'dial'; dial.tabIndex = 0
  dial.setAttribute('role', 'slider'); dial.setAttribute('aria-label', 'Tuner')
  dial.setAttribute('aria-valuemin', '0'); dial.setAttribute('aria-valuemax', String(LAST))
  const cv = document.createElement('canvas'), g = cv.getContext('2d')!
  const names = STATIONS.map(s => { const b = document.createElement('button'); b.textContent = s.name; b.tabIndex = -1; return b })
  dial.append(cv, ...names); el.append(dial)

  let w = 0, unit = 0
  const size = () => {
    w = dial.clientWidth; unit = (w - 80) / LAST
    const r = Math.min(devicePixelRatio, 2); cv.width = w * r; cv.height = TALL * r; g.setTransform(r, 0, 0, r, 0, 0)
    names.forEach((b, i) => { b.style.transform = `translateX(${STATIONS[i].at * unit}px)` })
  }
  const ro = new ResizeObserver(size); ro.observe(dial); size()

  let x = 0, v = 0, goal = 0, finger = 0, held = false, speed = 0, lastX = 0, lastT = 0, wheelEnd = 0
  // Every fine tick is a small string: the needle plucks it when it passes.
  const pluck = new Float32Array(LAST * FINE + 1)
  const go = (p: number) => { goal = settle(p); dial.setAttribute('aria-valuenow', String(goal)) }

  const { on, off } = listener()
  on(dial, 'pointerdown', e => { held = true; finger = x; speed = 0; lastX = e.clientX; lastT = e.timeStamp; dial.dataset.moved = ''; dial.setPointerCapture(e.pointerId) })
  on(dial, 'pointermove', e => {
    if (!held) return
    if (!e.buttons) { held = false; return go(finger) } // released where nobody could see it
    const d = (e.clientX - lastX) / unit, dt = Math.max(1, e.timeStamp - lastT) / 1000
    if (Math.abs(e.clientX - lastX) > 2) dial.dataset.moved = '1'
    finger = clamp(finger + d, -0.4, LAST + 0.4); speed = speed * 0.6 + (d / dt) * 0.4
    lastX = e.clientX; lastT = e.timeStamp; goal = detent(finger)
  })
  on(dial, 'pointerup', e => {
    held = false
    if (dial.dataset.moved) go(finger + (e.timeStamp - lastT < 60 ? speed * FLING : 0))
    else go((e.clientX - dial.getBoundingClientRect().left) / unit)
  })
  on(dial, 'pointercancel', () => { held = false; go(finger) })
  on(dial, 'wheel', e => {
    e.preventDefault()
    if (!wheelEnd) finger = goal
    finger = clamp(finger + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / 110, 0, LAST)
    goal = detent(finger); wheelEnd = performance.now() + 140
  }, { passive: false })
  on(dial, 'keydown', e => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]
    const jump = e.key === 'Home' ? 0 : e.key === 'End' ? LAST : step ? clamp(Math.round(goal) + step, 0, LAST) : null
    if (jump === null) return
    e.preventDefault(); goal = jump; dial.setAttribute('aria-valuenow', String(goal))
  })

  const stop = loop(el, dt => {
    if (wheelEnd && performance.now() > wheelEnd) { wheelEnd = 0; go(finger) }
    const was = x
    if (calm()) { x = goal; v = 0 }
    else for (let i = 0; i < 4; i++) { v += (STIFF * (goal - x) * (held ? 4 : 1) - DAMP * v * (held ? 2 : 1)) * dt / 4; x += v * dt / 4 }
    const a = Math.ceil(Math.min(was, x) * FINE), b = Math.floor(Math.max(was, x) * FINE)
    if (!calm()) for (let k = a; k <= b; k++) if (k >= 0 && k < pluck.length) pluck[k] = 1

    g.clearRect(0, 0, w, TALL)
    for (let k = 0; k < pluck.length; k++) {
      const p = k / FINE, main = k % FINE === 0, station = main && isStation(p), px = 1 + p * unit
      const swell = Math.exp(-(((p - x) * unit / SWELL) ** 2))
      pluck[k] *= Math.exp(-7 * dt)
      const h = (station ? 64 : main ? REST + 12 : REST) + swell * GROW + pluck[k] * 16
      g.globalAlpha = Math.min(1, (station ? 0.9 : main ? 0.55 : 0.24) + swell * 0.4)
      g.fillStyle = '#ecebdf'
      g.fillRect(px - 0.5, 0, station ? 1.5 : 1, h)
    }
    g.globalAlpha = 1; g.fillStyle = '#ffb454'; g.fillRect(1 + x * unit - 1, 0, 2, TALL)
    names.forEach((n, i) => n.toggleAttribute('data-on', STATIONS[i].at <= x + 0.5 && (STATIONS[i + 1]?.at ?? 99) > x + 0.5))
  })
  return () => { stop(); off(); ro.disconnect(); dial.remove(); unstyle() }
}
export default mount
