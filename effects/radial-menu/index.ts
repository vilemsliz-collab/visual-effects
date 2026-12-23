import type { Mount } from '../../src/types'
import { calm, chase, listener, loop, style } from '../../src/kit'

export interface Target { id: string; x: number; y: number }

const FREE = { k: 210, c: 14 }      // let go: swings past the middle about twice
const HELD = { k: 1500, c: 72 }     // held: close behind the finger, no overshoot
const CORD = { k: 1100, c: 7 }      // the belly of the string: rings on after the dot has stopped
const STEP = 1 / 240

/**
 * The dot on its string. The middle is 0,0. While held it follows the finger;
 * past `reach` the string gets stiffer, near a target the target takes over.
 * One set of place and speed serves every state, so any switch is seamless.
 */
export class Pull {
  x = 0; y = 0
  hot: string | null = null
  held = false
  /** The belly of the string, measured from the middle of the straight line */
  private bx = 0; private by = 0; private bu = 0; private bv = 0
  private u = 0; private v = 0
  private gx = 0; private gy = 0
  private rest = 0

  /** Where the finger is. `aspect` = height / width of the rings. */
  aim(px: number, py: number, reach: number, targets: Target[], aspect = 1) {
    this.held = true
    const d = Math.hypot(px, py / aspect) || 1
    this.hot = null
    let best = 0.62 // radians either side: a rough direction is enough
    const out = (t: Target) => Math.hypot(t.x, t.y / aspect)
    if (d > 0.55 * Math.min(...targets.map(out))) {
      // The ring is chosen by distance, the target on it by direction.
      const far = (t: Target) => Math.abs(out(t) - d)
      const near = Math.min(...targets.map(far))
      for (const t of targets) {
        if (far(t) > near + reach * 0.3) continue
        const a = Math.atan2(t.y / aspect, t.x) - Math.atan2(py / aspect, px)
        const off = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)))
        if (off < best) { best = off; this.hot = t.id }
      }
    }
    const limit = d > reach ? (reach + 46 * (1 - Math.exp((reach - d) / 90))) / d : 1
    this.gx = px * limit; this.gy = py * limit
    const t = targets.find(t => t.id === this.hot)
    if (t) { this.gx += (t.x - this.gx) * 0.86; this.gy += (t.y - this.gy) * 0.86 }
  }

  free() { this.held = false; this.hot = null; this.gx = this.gy = 0 }
  /** Everything to rest at once, for reduced motion */
  settle() { this.x = this.gx; this.y = this.gy; this.u = this.v = this.bx = this.by = this.bu = this.bv = 0 }

  step(dt: number) {
    const { k, c } = this.held ? HELD : FREE
    for (this.rest += dt; this.rest >= STEP; this.rest -= STEP) {
      const au = k * (this.gx - this.x) - c * this.u, av = k * (this.gy - this.y) - c * this.v
      this.u += au * STEP; this.v += av * STEP
      this.x += this.u * STEP; this.y += this.v * STEP
      // The belly is dragged behind by the sideways part of the dot's acceleration.
      const len = Math.hypot(this.x, this.y) || 1, nx = -this.y / len, ny = this.x / len
      const side = (au * nx + av * ny) * 0.22
      this.bu += (-CORD.k * this.bx - CORD.c * this.bu - side * nx) * STEP
      this.bv += (-CORD.k * this.by - CORD.c * this.bv - side * ny) * STEP
      this.bx += this.bu * STEP; this.by += this.bv * STEP
    }
  }

  get still() { return !this.held && Math.abs(this.x) + Math.abs(this.y) < 0.05 && Math.abs(this.u) + Math.abs(this.v) < 0.5 }

  /** SVG path from the middle to the dot */
  get path() {
    const f = (n: number) => n.toFixed(1)
    return `M0 0Q${f(this.x / 2 + this.bx * 2)} ${f(this.y / 2 + this.by * 2)} ${f(this.x)} ${f(this.y)}`
  }
}

/** Points on an ellipse at equal distances along its edge. turn 0…1, 0 = right. */
export function ellipse(aspect: number) {
  const N = 180, sum = [0]
  for (let i = 1; i <= N; i++) {
    const t = ((i - 0.5) / N) * Math.PI * 2
    sum.push(sum[i - 1] + Math.hypot(Math.sin(t), aspect * Math.cos(t)))
  }
  return (turn: number, a: number) => {
    const s = (((turn % 1) + 1) % 1) * sum[N]
    let i = 1
    while (sum[i] < s) i++
    const t = ((i - 1 + (s - sum[i - 1]) / (sum[i] - sum[i - 1])) / N) * Math.PI * 2
    return { x: Math.cos(t) * a, y: Math.sin(t) * a * aspect }
  }
}

const mount: Mount = el => {
  const unstyle = style(el, `
    & { background: #09090a; color: #f1f1f2; touch-action: none; user-select: none; }
    & .mid { position: absolute; left: 50%; top: 50%; }
    & svg { position: absolute; overflow: visible; pointer-events: none; }
    & path { fill: none; stroke: #f1f1f2; }
    & .dot { position: absolute; width: 56px; height: 56px; margin: -28px; border-radius: 50%; cursor: grab; }
    & .dot::after { content: ''; position: absolute; inset: 20px; border-radius: 50%; background: #ff6b3d; transition: transform 240ms cubic-bezier(.23,1,.32,1); }
    & .dot:active { cursor: grabbing; } & .dot:hover::after { transform: scale(1.25); }
    & .word { position: absolute; width: 96px; margin: -20px -48px; padding: 14px 0 6px; text-align: center; color: #96969e; transition: color 160ms; }
    & .word::before { content: ''; display: block; width: 7px; height: 7px; margin: 0 auto 9px; border-radius: 50%; background: currentColor; transition: transform 240ms cubic-bezier(.23,1,.32,1); }
    & .word[data-hot], & .word:hover, & .word[data-on] { color: #f1f1f2; } & .word[data-hot]::before { transform: scale(2); }
    & .word[data-on]::before { background: #ff6b3d; }
  `)
  const mid = Object.assign(document.createElement('div'), { className: 'mid' })
  const WORDS = ['Work', 'About', 'Contact', 'Notes', 'Tools']
  mid.innerHTML = `<svg width="1" height="1"><path/></svg>${WORDS.map(w => `<button class="word" data-id="${w}">${w}</button>`).join('')}<button class="dot" aria-label="Menu"></button>`
  el.append(mid)
  const path = mid.querySelector('path')!, dot = mid.querySelector<HTMLElement>('.dot')!
  const words = [...mid.querySelectorAll<HTMLElement>('.word')]
  const pull = new Pull(), at = ellipse(0.56), quiet = calm()
  let turn = 0, speed = 0, moved = 0, targets: Target[] = [], finger: { x: number; y: number } | null = null
  const reach = () => Math.min(el.clientWidth * 0.3, el.clientHeight * 0.55)
  const choose = (id: string | null) => words.forEach(w => w.toggleAttribute('data-on', w.dataset.id === id))
  const { on, off } = listener()
  const track = (e: PointerEvent) => {
    const r = mid.getBoundingClientRect()
    finger = { x: e.clientX - r.x, y: e.clientY - r.y }
  }
  on(dot, 'pointerdown', e => { dot.setPointerCapture(e.pointerId); track(e) })
  // A button that is no longer down ends the pull, whatever event got lost.
  on(el, 'pointermove', e => { moved = 1; if (finger && !e.buttons) drop(false); else if (finger) track(e) })
  const drop = (pick: boolean) => { if (!finger) return; if (pick && pull.hot) choose(pull.hot); finger = null; pull.free() }
  on(window, 'pointerup', () => drop(true)); on(window, 'blur', () => drop(false)); on(dot, 'pointercancel', () => drop(false)); on(dot, 'lostpointercapture', () => drop(false))
  words.forEach(w => on(w, 'click', () => choose(w.dataset.id!)))

  const stop = loop(el, dt => {
    // The ring waits while somebody is aiming.
    moved = Math.max(0, moved - dt)
    speed = chase(speed, quiet || finger || moved > 0 ? 0 : 0.006, 4, dt)
    turn += speed * dt
    targets = words.map((w, i) => {
      const p = at(turn + i / words.length - 0.2, reach())
      w.style.transform = `translate3d(${p.x}px,${p.y}px,0)`
      return { id: w.dataset.id!, ...p }
    })
    if (finger) pull.aim(finger.x, finger.y, reach(), targets, 0.56)
    if (quiet) pull.settle(); else pull.step(dt)
    dot.style.transform = `translate3d(${pull.x}px,${pull.y}px,0)`
    path.setAttribute('d', pull.path)
    path.style.strokeWidth = String(1.6 - Math.min(1, Math.hypot(pull.x, pull.y) / reach()) * 0.8)
    words.forEach(w => w.toggleAttribute('data-hot', w.dataset.id === pull.hot))
  })
  return () => { stop(); off(); mid.remove(); unstyle() }
}
export default mount
