import type { Mount } from '../../src/types'
import { calm, clamp, listener, loop, mix, Spring, style } from '../../src/kit'
import { picture, RATIO } from '../../src/media'

export interface Box { x: number; y: number; w: number; h: number }

const GLIDE = 0.16  // seconds of the throwing speed a window still travels
const EDGE = 24     // px kept free around the stage

/**
 * One window. x and y are springs, so a throw is only a new goal: the window
 * carries on at the speed of the hand and can be caught at any point.
 * `p` is how open it is: 0 lies exactly on the file it came from.
 */
export class Win {
  x = new Spring(0, 9)
  y = new Spring(0, 9)
  p = new Spring(0, 13)
  w = 0; h = 0
  private grab: { dx: number; dy: number } | null = null
  private trail: { x: number; y: number; t: number }[] = []

  place(x: number, y: number) { this.x.x = this.x.goal = x; this.y.x = this.y.goal = y; this.x.v = this.y.v = 0 }

  /** A window in flight stops in the hand. */
  hold(px: number, py: number) {
    this.place(this.x.x, this.y.x)
    this.grab = { dx: px - this.x.x, dy: py - this.y.x }
    this.trail = []
  }

  drag(px: number, py: number, now: number) {
    if (!this.grab) return
    this.place(px - this.grab.dx, py - this.grab.dy)
    this.trail.push({ x: px, y: py, t: now })
    while (this.trail[0].t < now - 90) this.trail.shift()
  }

  drop(now: number, stage: { w: number; h: number }) {
    if (!this.grab) return
    this.grab = null
    const a = this.trail[0], b = this.trail.at(-1)
    // A hand that stopped before letting go does not throw.
    if (a && b && b.t > a.t && now - b.t < 60) {
      this.x.v = clamp((b.x - a.x) / (b.t - a.t) * 1000, -3200, 3200)
      this.y.v = clamp((b.y - a.y) / (b.t - a.t) * 1000, -3200, 3200)
    }
    this.x.goal = this.x.x + this.x.v * GLIDE; this.y.goal = this.y.x + this.y.v * GLIDE
    this.keep(stage)
  }

  /** The goal always lies inside the stage; the way there may overshoot it. */
  keep({ w, h }: { w: number; h: number }) {
    if (this.grab) return
    this.x.goal = clamp(this.x.goal, EDGE, Math.max(EDGE, w - this.w - EDGE))
    this.y.goal = clamp(this.y.goal, EDGE, Math.max(EDGE, h - this.h - EDGE))
  }

  step(dt: number) { this.x.step(dt); this.y.step(dt); this.p.step(dt) }

  /** Transform that lays the picture area (`inner`, measured inside the window) on the file at p = 0 */
  transform(file: Box, inner: { x: number; y: number; w: number }) {
    const p = this.p.x, s = mix(file.w / inner.w, 1, p)
    return `translate3d(${mix(file.x - inner.x * file.w / inner.w, this.x.x, p)}px,${mix(file.y - inner.y * file.w / inner.w, this.y.x, p)}px,0) scale(${s})`
  }
}

const mount: Mount = el => {
  const unstyle = style(el, `
    & { background: #09090a; color: #f1f1f2; user-select: none; }
    & .file { position: absolute; width: 150px; padding: 0; }
    & img { display: block; width: 100%; aspect-ratio: ${RATIO}; border-radius: 4px; pointer-events: none; }
    & .win { position: absolute; left: 0; top: 0; background: #161618; border-radius: 12px; padding: 0 8px 8px; transform-origin: 0 0; touch-action: none; cursor: grab; box-shadow: 0 0 0 1px #2a2a2e; }
    & .win:active { cursor: grabbing; }
    & .bar { display: flex; justify-content: space-between; align-items: center; height: 40px; padding-left: 8px; color: #96969e; }
    & .shut { width: 32px; height: 32px; }
    & .size { position: absolute; right: 0; bottom: 0; width: 24px; height: 24px; cursor: nwse-resize; }
    & .size::after { content: ''; position: absolute; right: 5px; bottom: 5px; width: 8px; height: 8px; border: solid #96969e; border-width: 0 1.5px 1.5px 0; border-radius: 0 0 5px 0; }
  `)
  const { on, off } = listener(), quiet = calm()
  const order: number[] = []
  const stage = () => ({ w: el.clientWidth, h: el.clientHeight })
  const SPOTS = [[0.08, 0.16], [0.1, 0.62], [0.44, 0.8], [0.8, 0.14], [0.78, 0.66]]
  const items = SPOTS.map(([fx, fy], i) => {
    const file = Object.assign(document.createElement('button'), { className: 'file', ariaLabel: `Open picture ${i + 1}` })
    file.innerHTML = `<img alt="" draggable="false" src="${picture(i, 640)}">`
    const win = document.createElement('div')
    win.className = 'win'; win.inert = true
    win.innerHTML = `<div class="bar">Picture ${i + 1}<button class="shut" aria-label="Close">×</button></div><img alt="" draggable="false" src="${picture(i, 900)}"><div class="size"></div>`
    el.append(file, win)
    const box = new Win(), at = { x: 0, y: 0, w: 150, h: 150 / RATIO }
    const width = (w: number) => {
      box.w = clamp(w, 240, el.clientWidth * 0.7); box.h = (box.w - 16) / RATIO + 48
      win.style.width = `${box.w}px`
    }
    const raise = () => { const n = order.indexOf(i); if (n >= 0) order.splice(n, 1); order.push(i); order.forEach((k, z) => { items[k].win.style.zIndex = String(z + 1) }) }
    const show = (yes: boolean) => {
      box.p.goal = yes ? 1 : 0; win.inert = !yes
      if (yes) raise()
      if (yes && box.p.x < 0.01) {
        width(460)
        box.place(mix(at.x, (el.clientWidth - box.w) / 2, 0.6), mix(at.y, (el.clientHeight - box.h) / 2, 0.6)); box.keep(stage())
      }
      if (quiet) box.p.x = box.p.goal
    }
    let size: { x: number; w: number } | null = null
    on(file, 'click', () => show(box.p.goal === 0))
    on(win.querySelector('.shut')!, 'click', () => show(false))
    on(win, 'pointerdown', e => {
      if ((e.target as Element).closest('.shut')) return
      raise(); win.setPointerCapture(e.pointerId)
      if ((e.target as Element).closest('.size')) size = { x: e.clientX, w: box.w }
      else box.hold(e.clientX, e.clientY)
    })
    // A button that is no longer down ends the drag, whatever event got lost.
    on(win, 'pointermove', e => { if (!e.buttons) drop(e); else if (size) width(size.w + e.clientX - size.x); else box.drag(e.clientX, e.clientY, e.timeStamp) })
    const drop = (e: Event) => { size = null; box.drop(e.timeStamp, stage()); box.keep(stage()) }
    on(window, 'pointerup', drop); on(window, 'pointercancel', drop); on(window, 'blur', drop); on(win, 'lostpointercapture', drop)
    return { file, win, box, at, fx, fy, show }
  })
  const fit = () => items.forEach(o => {
    o.at.x = o.fx * (el.clientWidth - 150); o.at.y = o.fy * (el.clientHeight - 84)
    o.file.style.transform = `translate3d(${o.at.x}px,${o.at.y}px,0)`
    o.box.keep(stage())
  })
  const ro = new ResizeObserver(fit); ro.observe(el); fit()
  items[1].show(true); items[3].show(true)

  const stop = loop(el, dt => items.forEach(({ win, box, at }) => {
    box.step(dt)
    win.style.transform = box.transform(at, { x: 8, y: 40, w: box.w - 16 })
    win.style.opacity = String(clamp(box.p.x * 4))
    win.style.visibility = box.p.x < 0.004 ? 'hidden' : ''
  }))
  return () => { stop(); off(); ro.disconnect(); items.forEach(o => { o.file.remove(); o.win.remove() }); unstyle() }
}
export default mount
