/** Small shared tools. Keep this file short: an effect should be readable on its own. */

/** Runs `step(dt, t)` every frame while the demo is on screen. dt and t in seconds. */
export function loop(el: Element, step: (dt: number, t: number) => void) {
  let raf = 0, last = 0, t = 0
  const tick = (now: number) => {
    const dt = Math.min((now - last) / 1000, 1 / 30)
    last = now; t += dt
    step(dt, t)
    raf = requestAnimationFrame(tick)
  }
  const io = new IntersectionObserver(([e]) => {
    cancelAnimationFrame(raf); raf = 0
    if (e.isIntersecting) { last = performance.now(); raf = requestAnimationFrame(tick) }
  })
  io.observe(el)
  return () => { io.disconnect(); cancelAnimationFrame(raf) }
}

/** Critically damped spring. Change `goal` at any time: it carries on from its place and speed. */
export class Spring {
  v = 0
  goal: number
  constructor(public x: number, public rate = 12) { this.goal = x }
  step(dt: number) {
    const d = this.x - this.goal, k = (this.v + this.rate * d) * dt, e = Math.exp(-this.rate * dt)
    this.x = this.goal + (d + k) * e
    this.v = (this.v - this.rate * k) * e
    return this.x
  }
  get still() { return Math.abs(this.x - this.goal) < 1e-3 && Math.abs(this.v) < 1e-2 }
}

/** Frame-rate independent chase */
export const chase = (x: number, goal: number, rate: number, dt: number) => goal + (x - goal) * Math.exp(-rate * dt)
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }

/** Listeners that can all be dropped at once */
export function listener() {
  const abort = new AbortController()
  return {
    on<K extends keyof HTMLElementEventMap>(el: EventTarget, type: K, fn: (e: HTMLElementEventMap[K]) => void, o: AddEventListenerOptions = {}) {
      el.addEventListener(type, fn as EventListener, { ...o, signal: abort.signal })
    },
    off: () => abort.abort(),
  }
}

/** Scoped styles for one demo: write `&` for the demo root. Removed with the returned function. */
export function style(el: HTMLElement, css: string) {
  const id = 'fx' + Math.random().toString(36).slice(2, 8)
  el.classList.add(id)
  const tag = document.createElement('style')
  tag.textContent = css.replaceAll('&', '.' + id)
  document.head.append(tag)
  return () => { tag.remove(); el.classList.remove(id) }
}

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
