import { clamp } from '../../src/kit'
import type { Pose } from '../card-helix/helix'

const N = 8

/**
 * One card that is either tied to a place or free.
 *
 * Tied: what is shown is the place plus an offset, and the offset runs out on a critically damped
 * spring. Changing the place only recomputes the offset, so the card carries on from
 * where it is, at the speed it has. Free: it drifts, turns, keeps off walls and the middle.
 */
export class Body {
  p = new Float64Array(N)
  v = new Float64Array(N)
  private o = new Float64Array(N)
  private ov = new Float64Array(N)
  private place = new Float64Array(N)
  private fresh = true
  free = false
  held = false
  rate = 5
  private side = 1

  /** Tie to a new place, or change places. The next `follow` call says where it is. */
  tie(rate = 5) { this.free = false; this.held = false; this.rate = rate; this.fresh = true }

  /** Follow the place. Call every frame while tied. */
  follow(place: Pose, dt: number) {
    const { p, v, o, ov } = this
    if (this.fresh) {
      this.fresh = false
      for (let i = 0; i < N; i++) { o[i] = p[i] - place[i]; ov[i] = v[i]; this.place[i] = place[i] }
      // Turn the short way round
      for (const i of [3, 4, 5]) o[i] = Math.atan2(Math.sin(o[i]), Math.cos(o[i]))
    }
    const e = Math.exp(-this.rate * dt)
    for (let i = 0; i < N; i++) {
      const k = (ov[i] + this.rate * o[i]) * dt
      o[i] = (o[i] + k) * e; ov[i] = (ov[i] - this.rate * k) * e
      const own = dt > 0 && Math.abs(place[i] - this.place[i]) < 2 ? (place[i] - this.place[i]) / dt : 0
      this.place[i] = place[i]
      p[i] = place[i] + o[i]; v[i] = own + ov[i]
    }
  }
  /** Put it somewhere at once. Only while it cannot be seen. */
  set(place: Pose) { this.o.fill(0); this.ov.fill(0); this.p.set(place); this.place.set(place); this.v.fill(0); this.fresh = false }
  /** How far it still is from its place */
  get off() { return Math.hypot(this.o[0], this.o[1], this.o[2]) + Math.abs(this.o[6]) }

  /** Let go. `r` is a random number 0..1 of its own. */
  release(r: number) {
    this.free = true
    this.side = this.p[2] < 0 ? -1 : 1
    const a = Math.atan2(this.p[1], this.p[0]) + (r - 0.5)
    this.v[0] = clamp(this.v[0], -3, 3) + Math.cos(a) * 0.9
    this.v[1] = clamp(this.v[1], -3, 3) + Math.sin(a) * 0.7
    this.v[2] = clamp(this.v[2], -2, 2)
    this.v[3] += (r - 0.5) * 0.9; this.v[4] += (0.5 - r) * 0.7; this.v[5] += (r > 0.5 ? 0.35 : -0.35) * (0.5 + r)
  }

  /** Free flight in a room of half width w and half height h, round a body of radius `core`. */
  float(dt: number, w: number, h: number, core: number) {
    const { p, v } = this
    if (this.held) return
    const push = (i: number, over: number, k: number) => { v[i] -= over * k * dt }
    if (Math.abs(p[0]) > w) push(0, p[0] - Math.sign(p[0]) * w, 5)
    if (Math.abs(p[1]) > h) push(1, p[1] - Math.sign(p[1]) * h, 5)
    // Cards in front stay in front: crossing over inside the glass would show.
    const z = this.side * p[2]
    if (z < 1.3) v[2] += this.side * (1.3 - z) * 4 * dt
    if (z > 2.4) v[2] -= this.side * (z - 2.4) * 4 * dt
    // Room for the object. Only for what floats in front of it.
    const d = Math.hypot(p[0], p[1])
    if (this.side > 0 && d < core) { const k = ((core - d) * 2.2 * dt) / Math.max(d, 0.05); v[0] += p[0] * k; v[1] += p[1] * k }
    // Air is thin: a throw dies slowly down to a drift that never ends.
    const speed = Math.hypot(v[0], v[1]), drag = Math.exp(-dt * (speed > 0.35 ? 0.55 : 0))
    v[0] *= drag; v[1] *= drag; v[2] *= Math.exp(-dt * 0.6)
    // Pictures tumble, but come back to face the visitor.
    for (const i of [3, 4]) { v[i] -= Math.sin(p[i]) * 0.9 * dt; v[i] *= Math.exp(-dt * 0.12) }
    v[5] *= Math.exp(-dt * (Math.abs(v[5]) > 0.16 ? 0.5 : 0))
    v[6] = (0.74 - p[6]) * 2; v[7] = (0.14 - p[7]) * 2
    for (let i = 0; i < N; i++) p[i] += v[i] * dt
  }

  /** The hand holds it at x, y on its own depth. */
  hold(x: number, y: number, dt: number) {
    const { p, v } = this, k = 1 - Math.exp(-20 * dt)
    for (const [i, to] of [[0, x], [1, y]] as const) {
      const d = (to - p[i]) * k
      p[i] += d; v[i] += (clamp(d / dt, -14, 14) - v[i]) * (1 - Math.exp(-14 * dt))
    }
    v[5] += (clamp(-v[0] * 0.12, -1, 1) - v[5]) * k
    for (const i of [3, 4, 5]) { v[i] *= i < 5 ? 1 - k * 0.3 : 1; p[i] += v[i] * dt }
  }
}

/** Free cards on the same side of the room keep a little distance, so none hides another for long. */
export function spreadOut(all: Body[], dt: number, gap = 2.3) {
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j]
    if (a.p[2] * b.p[2] < 0) continue
    const x = b.p[0] - a.p[0], y = (b.p[1] - a.p[1]) * 1.4, d = Math.hypot(x, y)
    if (d > gap || d < 1e-3) continue
    const k = ((gap - d) / d) * 1.1 * dt
    if (!a.held) { a.v[0] -= x * k; a.v[1] -= y * k }
    if (!b.held) { b.v[0] += x * k; b.v[1] += y * k }
  }
}
