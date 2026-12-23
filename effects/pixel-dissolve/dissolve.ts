/**
 * An object that comes and goes in square blocks.
 * `progress` 0 = whole, 1 = gone. A front travels up the object; blocks at the front
 * stand still for a moment as flat squares of colour, then leave.
 */
export const DISSOLVE = `
  uniform float uGone;    // 0 whole, 1 gone
  uniform float uCell;    // block size in drawing-buffer pixels
  uniform vec2 uSpan;     // bottom and top of the object in drawing-buffer pixels
  float blockHash(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  /** x: below 0 the block is gone. From 0 to 1 it is a flat square, above 1 the object is untouched. y: its own random number. */
  vec2 block(vec2 px) {
    vec2 c = floor(px / uCell);
    float r = blockHash(c), up = clamp(((c.y + .5) * uCell - uSpan.x) / max(uSpan.y - uSpan.x, 1.), 0., 1.);
    return vec2((up * .62 + r * .2 - uGone * 1.02 + .2 * step(uGone, 0.)) / .2 + step(uGone, .0001), r);
  }`

export const CELL = 1 / 46 // of the stage height

/**
 * Moves the object between places without ever sliding it: it leaves in blocks, changes place
 * while nothing of it is visible, and builds up again. Turning round half-way just runs back.
 */
export class Dissolve<Place> {
  gone = 1
  at: Place
  constructor(public place: Place, public seconds = 0.55) { this.at = place }
  step(dt: number) {
    const leave = this.place !== this.at
    this.gone = Math.min(1, Math.max(0, this.gone + (leave ? dt : -dt) / this.seconds))
    if (leave && this.gone === 1) this.at = this.place
    return this.gone
  }
  get still() { return this.place === this.at && this.gone === 0 }
}
