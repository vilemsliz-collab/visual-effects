import type { Mount } from '../../src/types'
import { calm, clamp, listener, loop, mix, Spring, style } from '../../src/kit'
import { picture } from '../../src/media'

/** start and end are columns of a 15-column plan */
const PHASES = [['One', 1, 3], ['Two', 3, 5], ['Three', 5, 8], ['Four', 7, 11], ['Five', 9, 12], ['Six', 11, 14], ['Seven', 13, 15]] as const
const COLUMN = 20   // degrees per column: 15 columns fill 300°, the gap shows where it begins
const LANE = 5.2    // distance of the rings, in hundredths of the dial's half size
const FAN = 11      // degrees between two names
const REST = 0.4    // share of a step in which the dial stands still
const RATE = 10

/** Overlapping phases go to different rings: the first ring that is free. */
export function lanes(list: readonly (readonly [string, number, number])[]) {
  const ends: number[] = []
  return list.map(([, a, b]) => {
    let k = ends.findIndex(e => e < a)
    if (k < 0) k = ends.length
    ends[k] = b
    return k
  })
}
const point = (r: number, deg: number) => `${(r * Math.cos(deg * Math.PI / 180)).toFixed(2)} ${(r * Math.sin(deg * Math.PI / 180)).toFixed(2)}`
const arc = (r: number, a: number, b: number) => `M${point(r, a)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${point(r, b)}`

const mount: Mount = el => {
  const n = PHASES.length, lane = lanes(PHASES)
  const drop = style(el, `
    & .scroll { position: absolute; inset: 0; overflow-y: auto; overscroll-behavior: contain; background: #101311; color: #eef1ec; }
    & .run { height: ${100 + n * 34}%; }
    & .stage-in { position: sticky; top: 0; overflow: clip; }
    & .dial { position: absolute; will-change: transform; }
    & .disc { position: absolute; left: 22%; top: 22%; width: 56%; height: 56%; border-radius: 50%; }
    & svg { position: absolute; inset: 0; }
    & path { fill: none; stroke: #eef1ec; stroke-width: 2.6; }
    & .names button { position: absolute; left: 0; top: 0; white-space: nowrap; font: 44px/52px Georgia, serif; transform-origin: 0 50%; will-change: transform; }`)
  const scroll = Object.assign(document.createElement('div'), { className: 'scroll', tabIndex: 0 })
  scroll.innerHTML = `<div class="run"><div class="stage-in"><div class="dial"><canvas class="disc" width="8" height="600"></canvas><svg viewBox="-100 -100 200 200">
    ${PHASES.map(([, a, b], i) => `<path d="${arc(97 - lane[i] * LANE, (a - 1) * COLUMN + 1, b * COLUMN - 1)}"/>`).join('')}</svg></div>
    <div class="names">${PHASES.map(([t]) => `<button>${t}</button>`).join('')}</div></div></div>`
  el.append(scroll)
  const $ = <T extends Element = HTMLElement>(q: string) => [...scroll.querySelectorAll<T>(q)]
  const [stage] = $('.stage-in'), [dial] = $('.dial'), arcs = $<SVGPathElement>('path'), names = $('.names button')
  // The disc is one stretched column of a picture, turning with the dial.
  const im = Object.assign(new Image(), { src: picture(9, 1200) })
  im.onload = () => $<HTMLCanvasElement>('canvas')[0].getContext('2d')!.drawImage(im, im.naturalWidth * 0.4, 0, 1, im.naturalHeight, 0, 0, 8, 600)

  let h = 1, r = 0, cx = 0
  const ro = new ResizeObserver(() => {
    h = el.clientHeight; r = h * 0.62; cx = el.clientWidth * 0.12
    stage.style.height = `${h}px`
    Object.assign(dial.style, { width: `${2 * r}px`, height: `${2 * r}px`, left: `${cx - r}px`, top: `${h / 2 - r}px` })
  })
  ro.observe(el)
  const { on, off } = listener()
  names.forEach((b, i) => on(b, 'click', () => scroll.scrollTo({ top: (i + 0.5) * h * 0.34, behavior: calm() ? 'auto' : 'smooth' })))

  const middle = (i: number) => { const [, a, b] = PHASES[clamp(i, 0, n - 1)]; return ((a - 1 + b) / 2) * COLUMN }
  const at = new Spring(0, RATE)
  const stop = loop(el, dt => {
    const s = clamp(scroll.scrollTop / (h * 0.34) - 0.5, 0, n - 1), k = Math.floor(s), t = clamp((s - k - REST / 2) / (1 - REST))
    at.goal = k + t * t * (3 - 2 * t)
    if (calm()) { at.x = Math.round(at.goal); at.v = 0 } else at.step(dt)
    const i = Math.floor(at.x), f = at.x - i
    dial.style.transform = `rotate(${-mix(middle(i), middle(i + 1), f)}deg)`
    names.forEach((b, j) => {
      const d = j - at.x, near = clamp(1 - Math.abs(d)), a = d * FAN * Math.PI / 180, reach = r * 1.07
      b.style.transform = `translate3d(${cx + reach * Math.cos(a)}px,${h / 2 + reach * Math.sin(a) - 26}px,0) scale(${mix(0.5, 1, near)})`
      const seen = clamp(3.4 - Math.abs(d))
      b.style.opacity = String(mix(0.64, 1, near) * seen); b.style.pointerEvents = seen > 0.5 ? '' : 'none'
      arcs[j].style.opacity = String(mix(0.26, 1, near))
    })
  })
  return () => { stop(); off(); ro.disconnect(); im.onload = null; scroll.remove(); drop() }
}
export default mount
