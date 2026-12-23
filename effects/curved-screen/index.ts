import type { Mount } from '../../src/types'
import { calm, chase, clamp, listener, loop, mix, smooth, Spring } from '../../src/kit'
import { picture, RATIO } from '../../src/media'
import { Screen, unbend, wall } from './screen'

const COUNT = 12
const TALL = 0.62, SMALL = 0.6   // height of the middle picture (share of the stage), and of the others (share of it)
const GAP = 0.05                 // share of the stage height
const RADIUS = 0.92, TIGHT = 0.3 // radius of the wall in stage widths, and how much of it speed takes away

/** Pictures side by side, the tuned one larger. `pos` may be between two of them. */
export function reel(pos: number, ratios: number[], w: number, h: number) {
  const tall = Math.min(h * TALL, (w * 0.56) / RATIO)
  const sizes = ratios.map((r, i) => { const k = tall * mix(1, SMALL, smooth(0, 1, Math.abs(i - pos))); return { w: k * r, h: k } })
  let x = 0
  const mid = sizes.map(s => { const m = x + s.w / 2; x += s.w + h * GAP; return m })
  const i = clamp(Math.floor(pos), 0, ratios.length - 2), at = mix(mid[i], mid[i + 1], pos - i)
  return sizes.map((s, k) => ({ x: mid[k] - at, y: 0, ...s }))
}

const mount: Mount = el => {
  Object.assign(el.style, { background: '#1a1c18', cursor: 'grab', touchAction: 'none' })
  const stage = wall(el), ratios = Array<number>(COUNT).fill(RATIO)
  const screens = ratios.map((_, i) => { const s = new Screen(picture(i)); stage.scene.add(s.mesh); return s })
  const pos = new Spring(3, 9)
  let held = false, moved = 0, last = 0, lastT = 0, speed = 0, tight = 0, idle = 0, spots = reel(3, ratios, stage.view.x, stage.view.y)
  const rest = () => { pos.goal = clamp(Math.round(pos.goal), 0, COUNT - 1) }

  const drop = () => { held = false; pos.goal += speed * 0.18; rest() }

  const { on, off } = listener()
  on(el, 'pointerdown', e => { held = true; moved = 0; speed = 0; last = e.clientX; lastT = e.timeStamp; pos.goal = pos.x; el.setPointerCapture(e.pointerId) })
  on(el, 'pointermove', e => {
    if (!held) return
    if (!e.buttons) return drop() // released where nobody could see it
    const d = (last - e.clientX) / (stage.view.y * 0.72), dt = Math.max(1, e.timeStamp - lastT) / 1000
    moved += Math.abs(e.clientX - last); last = e.clientX; lastT = e.timeStamp
    speed = speed * 0.6 + (d / dt) * 0.4; pos.goal = clamp(pos.goal + d, -0.3, COUNT - 0.7)
  })
  on(el, 'pointerup', e => {
    if (!held) return
    if (moved < 5) {
      held = false
      const r = el.getBoundingClientRect(), p = unbend(e.clientX - r.left - r.width / 2, 0, screens[0].u.uCurve.value, stage.view.z)
      const hit = spots.findIndex(s => Math.abs(p.x - s.x) < s.w / 2)
      if (hit >= 0) pos.goal = hit
    } else drop()
  })
  on(el, 'pointercancel', () => held && drop())
  on(el, 'wheel', e => {
    e.preventDefault()
    pos.goal = clamp(pos.goal + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / 260, 0, COUNT - 1)
    clearTimeout(idle); idle = window.setTimeout(rest, 140)
  }, { passive: false })
  on(window, 'keydown', e => { if (e.key === 'ArrowRight') { pos.goal++; rest() } if (e.key === 'ArrowLeft') { pos.goal--; rest() } })

  const stop = loop(el, dt => {
    if (calm() && !held) { pos.x = pos.goal; pos.v = 0 } else pos.step(dt)
    tight = chase(tight, calm() ? 0 : Math.min(1, Math.abs(pos.v) / 8), 6, dt)
    const curve = 1 / (stage.view.x * RADIUS * (1 - TIGHT * tight))
    spots = reel(pos.x, ratios, stage.view.x, stage.view.y)
    screens.forEach((s, i) => {
      s.place(spots[i], curve, stage.view)
      s.mesh.renderOrder = -Math.abs(i - pos.x)
      s.u.uAlpha.value = chase(s.u.uAlpha.value, s.ready ? 1 : 0, 5, dt)
    })
    stage.draw()
  })
  return () => { stop(); off(); clearTimeout(idle); screens.forEach(s => s.dispose()); stage.stop(); el.removeAttribute('style') }
}
export default mount
