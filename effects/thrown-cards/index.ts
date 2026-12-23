import type { Mount } from '../../src/types'
import { calm, style } from '../../src/kit'
import { picture } from '../../src/media'
import { throwCards, type Throw } from './throw'

/** Board first, then its snapshots: [width share, at, span, x, y, rest, spin, from, arc, weight] */
const PLAN: [number, ...number[]][] = [
  [.34, 1.0, .95, -.16, .02, -4, 22, 1, .16, 1],
  [.2, 1.25, .7, .27, -.24, 7, 95, 1, .3, .2],
  [.24, 1.5, .75, .22, .2, -6, 60, 1, -.2, .4],
  [.34, 2.6, .95, .15, .02, 3, 22, -1, .16, 1],
  [.2, 2.85, .7, -.3, .2, -8, 90, -1, .3, .2],
  [.22, 3.1, .75, -.24, -.22, 5, 70, -1, -.2, .3],
]

const mount: Mount = el => {
  const off = style(el, `
    & { overflow-y: auto; background: #f6f1e7; color: #2a1023; }
    & .run { height: 520%; }
    & .pin { position: sticky; top: 0; height: calc(100% / 5.2); overflow: clip; }
    & b { position: absolute; inset: 0; display: grid; place-content: center; font: 900 24vw/1 system-ui; letter-spacing: -.05em; }
    & a { position: absolute; left: 50%; top: 50%; border-radius: 20px; overflow: hidden; cursor: grab; touch-action: pan-y; user-select: none; transform: translate(200vw, 0); will-change: transform; }
    & a[data-held] { cursor: grabbing; }
    & img { display: block; width: 100%; aspect-ratio: 16 / 9; }`)
  el.innerHTML = `<div class="run"><div class="pin"><b>Work</b></div></div>`
  const pin = el.querySelector<HTMLElement>('.pin')!
  if (calm()) {
    // Without motion the cards simply lie there.
    PLAN.slice(0, 3).forEach(([w, , , x, y, rest], i) => pin.insertAdjacentHTML('beforeend', `<a style="width:${w * 100}%;transform:translate(-50%,-50%) translate(${x * 90}vw,${y * 90}vh) rotate(${rest}deg)"><img src="${picture(i)}" alt=""></a>`))
    return () => { el.innerHTML = ''; off() }
  }
  const list = PLAN.map(([w, at, span, x, y, rest, spin, from, arc, weight], i): Throw => {
    pin.insertAdjacentHTML('beforeend', `<a href="#thrown-cards" style="width:${w * 100}%"><img src="${picture(i * 2)}" alt=""></a>`)
    return { el: pin.lastElementChild as HTMLElement, at, span, x, y, rest, spin: spin * from, from: [from, arc], to: [-from, arc], weight }
  })
  el.scrollTop = el.clientHeight * 1.1
  const cards = throwCards(pin, list, { scroll: () => el.scrollTop / (el.clientHeight || 1) })
  return () => { cards.stop(); el.innerHTML = ''; off() }
}
export default mount
