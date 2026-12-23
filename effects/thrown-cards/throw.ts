import { chase, clamp, listener, mix, smooth, Spring } from '../../src/kit'

/** One card and the throw it makes. Lengths are shares of the stage, angles are degrees. */
export interface Throw {
  el: HTMLElement
  /** When it lies in the middle of its flight, in screens of scroll */
  at: number
  /** Screens of scroll from the middle to out of sight */
  span: number
  /** Where it hangs, measured from the centre of the stage */
  x: number
  y: number
  rest: number
  /** Turn made between the edge and the middle, and once more on the way out */
  spin: number
  /** Where it comes from and where it goes: [1, 0] is the right edge, [0, 1] the bottom, [-1, -.3] left and a little up */
  from: [number, number]
  to: [number, number]
  /** 0 = snapshot, 1 = heavy board. Heavy cards answer later and turn less when pushed. */
  weight: number
}

interface Options {
  /** Scroll position in screens. Must be cheap: read once per frame. */
  scroll: () => number
  /** Keyboard focus landed on a card that may be out of sight */
  onFocus?: (t: Throw) => void
}

const HANG = 0.3     // speed left in the middle of the flight, as a share of an even flight
const POWER = 2.8    // how hard it brakes on the way in and speeds up on the way out
const SLIDE = 2.4    // friction after a flick, per second
const TAKE = 2.2     // how fast scrolling takes a flicked card back into its flight
const DRIFT = 26     // px the lightest card moves with the pointer
const DRAG = 6       // px before a press becomes a drag

/** 0 hanging, 1 out of sight */
const flight = (v: number) => v * (HANG + (1 - HANG) * v ** (POWER - 1))
/** Turns from the way in to the way out without a corner */
const BEND = 0.12
const part = (u: number) => (Math.sqrt(u * u + BEND * BEND) + u) / 2
const REST = flight(BEND / 2) // what that rounding leaves in the middle

/** Place and turn of a card at `u`: -1 not here yet, 0 hanging, 1 gone. Also used to check a plan. */
export function pathOf(t: Omit<Throw, 'el'>, u: number, W: number, H: number, size: number) {
  const rest = REST * (1 - u * u)
  const a = flight(Math.min(1, part(-u))) - rest, b = flight(Math.min(1, part(u))) - rest
  const X = W / 2 + size * 0.62 + Math.abs(t.x) * W, Y = H / 2 + size * 0.62 + Math.abs(t.y) * H
  return {
    x: t.x * W + (t.from[0] * a + t.to[0] * b) * X,
    y: t.y * H + (t.from[1] * a + t.to[1] * b) * Y,
    r: t.rest + t.spin * (a - b),
  }
}

/**
 * Cards thrown across `stage`. Every card is placed from the scroll position alone,
 * so any moment can be stopped, reversed or jumped to. A hand can add to that:
 * the drag and the flick are an offset on top of the flight.
 */
export function throwCards(stage: HTMLElement, list: Throw[], { scroll, onFocus }: Options) {
  const { on, off } = listener()
  const px = new Spring(0, 5), py = new Spring(0, 5)
  let W = 1, H = 1, raf = 0, last = 0, top = list.length, past = scroll(), left = 0, up = 0

  const cards = list.map(t => ({
    t, s: new Spring(past, mix(15, 7, t.weight)), size: 1,
    x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0, // what the hand added
    bx: 0, by: 0, br: 0,                    // where the flight puts it
    held: false, gone: false,
  }))
  type Card = (typeof cards)[number]
  let grip: { c: Card; id: number; gx: number; gy: number; mx: number; my: number; sx: number; sy: number; moved: boolean } | null = null

  const base = (c: Card) => {
    const { t } = c, u = clamp((c.s.x - t.at) / t.span, -1, 1), at = pathOf(t, u, W, H, c.size)
    c.bx = at.x; c.by = at.y; c.br = at.r
    return Math.abs(u)
  }

  const frame = (now: number) => {
    const dt = Math.min((now - last) / 1000, 1 / 30)
    last = now
    const p = scroll(), moved = Math.abs(p - past)
    past = p
    px.step(dt); py.step(dt)
    let busy = !px.still || !py.still

    for (const c of cards) {
      c.s.goal = p; c.s.step(dt)
      const u = base(c)
      if (grip?.c === c && grip.moved) {
        // The card hangs from the finger: pulling off-centre turns it, the grip stays under the pointer.
        const a = c.r * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a)
        const gx = grip.gx * cos - grip.gy * sin, gy = grip.gx * sin + grip.gy * cos
        const tx = grip.mx - c.bx - gx, ty = grip.my - c.by - gy
        const nx = chase(c.x, tx, 28, dt), ny = chase(c.y, ty, 28, dt)
        c.vx = chase(c.vx, (nx - c.x) / dt, 18, dt); c.vy = chase(c.vy, (ny - c.y) / dt, 18, dt)
        c.x = nx; c.y = ny
        c.vr = (c.vr + (gx * c.vy - gy * c.vx) / c.size ** 2 * mix(1500, 500, c.t.weight) * dt) * Math.exp(-6 * dt)
        c.r += c.vr * dt
        busy = true
      } else if (c.x || c.y || c.r || c.vx || c.vy || c.vr) {
        const k = Math.exp(-SLIDE * dt), back = Math.exp(-TAKE * moved)
        c.vx *= k; c.vy *= k; c.vr *= k
        // The edge of the stage is a cushion, not a wall.
        const ox = c.bx + c.x, oy = c.by + c.y
        if (u < 0.5) {
          c.vx -= (ox - clamp(ox, -W * 0.46, W * 0.46)) * 60 * dt
          c.vy -= (oy - clamp(oy, -H * 0.42, H * 0.42)) * 60 * dt
        }
        c.x = (c.x + c.vx * dt) * back; c.y = (c.y + c.vy * dt) * back; c.r = (c.r + c.vr * dt) * back
        if (Math.hypot(c.vx, c.vy) < 2 && Math.abs(c.vr) < 0.5) c.vx = c.vy = c.vr = 0
        else busy = true
      }
      if (!c.s.still) busy = true

      const gone = u >= 1
      if (gone && c.gone) continue // parked outside, nothing to draw
      c.gone = gone
      if (gone) c.x = c.y = c.r = c.vx = c.vy = c.vr = 0
      const hand = 1 - smooth(0.75, 1, u), near = (1 - c.t.weight) * DRIFT
      const x = c.bx + c.x * hand + px.x * near, y = c.by + c.y * hand + py.x * near
      c.t.el.style.transform = `translate(-50%,-50%) translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) rotate(${(c.br + c.r * hand + px.x * near * 0.06).toFixed(3)}deg)`
    }
    raf = busy ? requestAnimationFrame(frame) : 0
  }
  const wake = () => { if (!raf) { last = performance.now() - 16; raf = requestAnimationFrame(frame) } }

  const measure = () => {
    W = stage.clientWidth; H = stage.clientHeight
    for (const c of cards) { c.size = Math.hypot(c.t.el.offsetWidth, c.t.el.offsetHeight); c.gone = false }
    wake()
  }
  const ro = new ResizeObserver(measure)
  ro.observe(stage)

  on(window, 'scroll', wake, { capture: true, passive: true })
  on(stage, 'pointermove', e => {
    if (e.pointerType !== 'mouse') return
    px.goal = e.clientX / innerWidth - 0.5; py.goal = e.clientY / innerHeight - 0.5
    wake()
  })

  for (const c of cards) {
    const { el } = c.t
    on(el, 'dragstart', e => e.preventDefault())
    on(el, 'focus', () => {
      if (!el.matches(':focus-visible')) return
      el.style.zIndex = String(++top) // never focused underneath another card
      onFocus?.(c.t)
    })
    on(el, 'pointerdown', e => {
      if (e.button || !e.isPrimary) return
      const r = stage.getBoundingClientRect()
      left = r.left + W / 2; up = r.top + H / 2
      const mx = e.clientX - left, my = e.clientY - up
      // Grip point in the card's own, unturned frame
      const a = -c.r * Math.PI / 180, dx = mx - c.bx - c.x, dy = my - c.by - c.y
      grip = { c, id: e.pointerId, mx, my, sx: mx, sy: my, moved: false, gx: dx * Math.cos(a) - dy * Math.sin(a), gy: dx * Math.sin(a) + dy * Math.cos(a) }
      c.vx = c.vy = c.vr = 0 // catching a flying card stops it
    })
  }

  // Listened to on the window: a quick hand leaves the card before the first move arrives.
  const drop = () => {
    if (!grip) return
    const { c, moved } = grip
    grip = null
    delete c.t.el.dataset.held
    if (moved) { // the click that ends a drag is not a click
      const eat = (e: Event) => { e.preventDefault(); e.stopPropagation() }
      addEventListener('click', eat, { capture: true, once: true })
      setTimeout(() => removeEventListener('click', eat, { capture: true }), 60)
    }
    wake()
  }
  on(window, 'pointermove', e => {
    if (!grip || grip.id !== e.pointerId) return
    if (!e.buttons) return drop() // let go somewhere we could not see
    const { el } = grip.c.t
    grip.mx = e.clientX - left; grip.my = e.clientY - up
    if (!grip.moved && Math.hypot(grip.mx - grip.sx, grip.my - grip.sy) > DRAG) {
      grip.moved = true
      el.setPointerCapture(e.pointerId)
      el.style.zIndex = String(++top)
      el.dataset.held = ''
    }
    wake()
  })
  on(window, 'pointerup', drop)
  on(window, 'pointercancel', drop)
  on(window, 'blur', drop)

  measure()
  return {
    wake,
    /** Where the card is now, for a picture that flies out of it */
    turn: (el: HTMLElement) => { const c = cards.find(x => x.t.el === el); return c ? c.br + c.r : 0 },
    stop() {
      off(); ro.disconnect(); cancelAnimationFrame(raf); raf = 0
      for (const c of cards) { c.t.el.style.transform = ''; c.t.el.style.zIndex = '' }
    },
  }
}
