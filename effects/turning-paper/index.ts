import type { Mount } from '../../src/types'
import { calm, clamp, loop, mix, Spring, style } from '../../src/kit'

const FROM = 0.45   // start of the sheet, in stage widths right of its place
const RATE = 5      // how softly the sheet follows the scroll
const SWING = 3.6   // natural speed of the pendulum, rad/s: one swing takes 1.7 s
const DRAG = 2.2    // air
const PUSH = 26     // degrees/s² for one stage width/s² of acceleration
const MOST = 24     // degrees

/** A sheet hanging from its top edge. Feed it the speed of its pin, read the angle. */
export class Pendulum {
  angle = 0; speed = 0
  private pin = 0
  step(dt: number, pinSpeed: number) {
    const push = clamp((pinSpeed - this.pin) / Math.max(dt, 1 / 240), -12, 12) * PUSH
    this.pin = pinSpeed
    for (let i = 0; i < 4; i++) {
      const h = dt / 4
      this.speed += (push - SWING * SWING * this.angle - DRAG * this.speed) * h
      this.angle = clamp(this.angle + this.speed * h, -MOST, MOST)
    }
    return this.angle
  }
}

const mount: Mount = el => {
  const drop = style(el, `
    & .scroll { position: absolute; inset: 0; overflow-y: auto; overscroll-behavior: contain; background: #101311; }
    & .run { height: 280%; }
    & .stage-in { position: sticky; top: 0; overflow: clip; display: grid; place-items: center; }
    & .word { position: absolute; color: #9ca69f; font-size: 20px; }
    & .sheet { width: min(44%, 560px); aspect-ratio: 5/6; padding: 40px; background: #fbfcfa; color: #151816; font: 34px/42px Georgia, serif;
      transform-origin: 50% -12%; will-change: transform; box-shadow: 0 40px 80px -30px #000a; }`)
  const scroll = Object.assign(document.createElement('div'), { className: 'scroll', tabIndex: 0 })
  scroll.innerHTML = '<div class="run"><div class="stage-in"><p class="word">Scroll</p><div class="sheet">A sheet of paper on a pin.</div></div></div>'
  el.append(scroll)
  const stage = scroll.querySelector<HTMLElement>('.stage-in')!, sheet = scroll.querySelector<HTMLElement>('.sheet')!
  let w = 0, h = 1
  const ro = new ResizeObserver(() => { w = el.clientWidth; h = el.clientHeight; stage.style.height = `${h}px` })
  ro.observe(el)
  const x = new Spring(FROM, RATE), hang = new Pendulum()
  const stop = loop(el, dt => {
    x.goal = mix(FROM, 0, clamp(scroll.scrollTop / (h * 1.1)))
    if (calm()) { x.x = 0; x.v = 0 } else x.step(dt)
    sheet.style.transform = `translate3d(${x.x * w}px,0,0) rotate(${hang.step(dt, x.v)}deg)`
  })
  return () => { stop(); ro.disconnect(); scroll.remove(); drop() }
}
export default mount
