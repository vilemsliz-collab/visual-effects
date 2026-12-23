import type { Mount } from '../../src/types'
import { calm, listener, loop, Spring, style } from '../../src/kit'

const LEAST = 0.6  // s, so that the number can be read
const MOST = 0.7    // s, then it goes on without the rest

/**
 * Three rolling columns. Give `step` the true progress (0…1); it returns
 * false when the number has gone into the dot.
 */
export class Count {
  private n = 0
  private t = 0
  private out = new Spring(0, 13)
  private col = 0
  constructor(private cols: HTMLElement[], private box: HTMLElement, private dot: HTMLElement) {
    this.col = cols[0].offsetWidth
    this.draw()
  }

  step(dt: number, real: number) {
    this.t += dt
    // Never ahead of the clock, never behind the longest wait.
    const clock = Math.min(1, this.t / LEAST), late = this.t >= MOST
    const goal = late ? 1 : Math.min(real, clock)
    this.n += (goal - this.n) * (1 - Math.exp(-14 * dt))
    if (goal === 1 && this.n > 0.994) { this.n = 1; this.out.goal = 1 }
    this.out.step(dt)
    this.draw()
    return this.out.x < 0.995
  }

  private draw() {
    const v = this.n * 100
    let gone = 0
    this.cols.forEach((c, i) => {
      const unit = 10 ** (2 - i), whole = Math.floor(v / unit)
      // A column only turns while the one to its right goes from 9 to 0.
      const turn = i === 2 ? v % 1 : Math.max(0, (v % unit) / unit * unit - (unit - 1))
      const digit = (whole % 10) + Math.min(1, turn)
      c.style.transform = `translate3d(0,${-digit / 11 * 100}%,0)`
      // Leading zeros are not shown, and what is shown stays in the middle.
      const seen = i === 2 ? 1 : Math.min(1, Math.max(0, v - unit + 1))
      c.parentElement!.style.opacity = String(seen)
      gone += 1 - seen
    })
    const p = this.out.x
    this.box.style.transform = `translate3d(${-gone * this.col / 2}px,0,0) scale(${1 - 0.97 * p})`
    this.box.style.opacity = String(1 - Math.max(0, (p - 0.55) / 0.45))
    this.dot.style.transform = `scale(${Math.max(0, (p - 0.5) * 2)})`
  }
}

/** The columns: 0 to 9 and 0 again, so that nine rolls into nought. */
export const digits = '0123456789' + '0'

const mount: Mount = el => {
  const unstyle = style(el, `
    & { background: #09090a; color: #f1f1f2; display: grid; place-items: center; cursor: pointer; }
    & > * { grid-area: 1 / 1; }
    & .num { display: flex; font-size: min(46vh, 30vw); line-height: 1; font-weight: 300; letter-spacing: -.04em; font-variant-numeric: tabular-nums; }
    & .num > span { height: 1em; overflow: hidden; } & .num i { display: block; font-style: normal; } & .num b { display: block; height: 1em; font-weight: inherit; }
    & .dot { width: 16px; height: 16px; border-radius: 50%; background: #ff6b3d; }
  `)
  el.insertAdjacentHTML('beforeend', `<div class="num">${`<span><i>${[...digits].map(d => `<b>${d}</b>`).join('')}</i></span>`.repeat(3)}</div><div class="dot"></div>`)
  const box = el.querySelector<HTMLElement>('.num')!, dot = el.querySelector<HTMLElement>('.dot')!
  const make = () => new Count([...box.querySelectorAll<HTMLElement>('i')], box, dot)
  let count = make(), t = 0, rest = 0
  const again = () => { count = make(); t = rest = 0 }
  const { on, off } = listener()
  on(el, 'click', again)
  const stop = loop(el, dt => {
    t += dt
    // Stands in for real loading: uneven, as real loading is.
    const real = calm() ? 1 : Math.min(1, t / 0.8 + 0.08 * Math.sin(t * 9))
    // In the demo it starts over by itself after a short look at the dot.
    if (!count.step(dt, real) && (rest += dt) > 0.8 && !calm()) again()
  })
  return () => { stop(); off(); box.remove(); dot.remove(); unstyle() }
}
export default mount
