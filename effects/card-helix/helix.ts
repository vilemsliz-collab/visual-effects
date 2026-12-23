import { clamp, mix, smooth, Spring } from '../../src/kit'

/** Position, turn, size and bend of one card. Everything that moves is one of these numbers. */
export type Pose = Float64Array // x y z rx ry rz size bend
export const pose = (): Pose => new Float64Array(8)

export const HELIX = {
  radius: 3.5,
  /** Turn from one card to the next. 110° leaves the middle of the room free when a card stands in its place. */
  step: (110 * Math.PI) / 180,
  rise: 0.7,
  /** Where the framed card stands: front left */
  home: (-50 * Math.PI) / 180,
  bend: 0.16,
}

/** Place on the helix. `n` is the distance from the framed card, in cards. */
export function onHelix(n: number, out: Pose, speed = 0) {
  const a = HELIX.home + n * HELIX.step, near = 1 - smooth(0, 0.8, Math.abs(n))
  // Never side-on: pictures lean with the circle at its sides and face the visitor in front and at the back.
  const turn = Math.sin(a) * mix(0.72, 0.36, near)
  out[0] = Math.sin(a) * HELIX.radius
  out[1] = -n * HELIX.rise
  out[2] = Math.cos(a) * HELIX.radius
  out[3] = 0
  out[4] = turn
  out[5] = 0
  out[6] = mix(1, 1.16, near)
  out[7] = mix(HELIX.bend, 0.05, near) + clamp(Math.abs(speed) * 0.02, 0, 0.12)
  return out
}

/** Shortest way round an endless row of `count` cards */
export const wrap = (n: number, count: number) => ((((n + count / 2) % count) + count) % count) - count / 2

/**
 * Drives the row. Wheel and drag move a goal, a spring follows it, and when the hand
 * has left for a moment the goal slides to the nearest whole card.
 */
export class Flow {
  x = new Spring(0, 6.5)
  private idle = 0
  held = false
  /** Move by a number of cards */
  push(cards: number) { this.x.goal += cards; this.idle = 0 }
  go(card: number) { this.x.goal = card; this.idle = 1 }
  /** End of a drag: carry on by what the speed is worth, and land on a card */
  release() { this.held = false; this.x.goal = Math.round(this.x.x + this.x.v * 0.28); this.idle = 1 }
  step(dt: number) {
    this.idle += dt
    if (!this.held && this.idle > 0.16) this.x.goal = Math.round(this.x.goal)
    // A dragged row sits on the hand, a free one glides.
    this.x.rate = this.held ? 22 : 6.5
    return this.x.step(dt)
  }
  get speed() { return this.x.v }
}
