import type { Mount } from '../../src/types'
import { calm, listener, style } from '../../src/kit'

const FAR = 135       // % of the line height a letter travels, enough to leave the slit
const TALL = 1.3      // how much it stretches on the way
const NEXT = 22       // ms from one letter to the next
const LONGEST = 380   // ms from the first letter to the last, however long the text
const TEXTS = ['Letter roll', 'One text leaves', 'The next one follows', 'However long it is', 'And back again']

/** Rolls `text` into `slit`. `sign` 1 goes up, -1 goes down. */
export function roll(slit: HTMLElement, text: string, sign: 1 | -1) {
  const step = (n: number) => Math.min(NEXT, LONGEST / n)
  for (const old of [...slit.children] as HTMLElement[]) {
    if (calm()) { old.remove(); continue }
    if (old.dataset.gone) continue
    old.dataset.gone = ''
    const letters = [...old.children] as HTMLElement[], h = old.offsetHeight
    // Read all places first: a text can be sent away before it has fully arrived.
    const now = letters.map(l => new DOMMatrix(getComputedStyle(l).transform))
    const moves = letters.map((l, i) => {
      l.getAnimations().forEach(a => a.cancel())
      l.style.transformOrigin = sign > 0 ? '50% 100%' : '50% 0%'
      if (Math.abs(now[i].f) > h) { l.style.visibility = 'hidden'; return null } // was not in sight yet
      return l.animate([{ transform: `translateY(${now[i].f}px) scaleY(${now[i].d})` }, { transform: `translateY(${-sign * FAR}%) scaleY(${TALL})` }],
        { duration: 480, delay: i * step(letters.length), easing: 'cubic-bezier(0.25, 0.6, 0.35, 1)', fill: 'both' })
    }).filter(m => m !== null)
    if (moves.length) moves[moves.length - 1].onfinish = () => old.remove()
    else old.remove()
  }
  const line = document.createElement('span'), letters = [...text]
  line.append(...letters.map(c => Object.assign(document.createElement('span'), { textContent: c === ' ' ? '\u00a0' : c })))
  slit.append(line)
  if (calm()) return
  ;([...line.children] as HTMLElement[]).forEach((l, i) => {
    l.style.transformOrigin = sign > 0 ? '50% 0%' : '50% 100%'
    l.animate([{ transform: `translateY(${sign * FAR}%) scaleY(${TALL})` }, { transform: 'none' }],
      { duration: 700, delay: 60 + i * step(letters.length), easing: 'cubic-bezier(0.34, 1.5, 0.64, 1)', fill: 'backwards' })
  })
}

const mount: Mount = el => {
  const drop = style(el, `
    & { display: grid; place-items: center; cursor: pointer; user-select: none; }
    & p { display: grid; height: 1.2em; overflow: clip; font: 500 clamp(28px, 6vw, 88px)/1.2 ui-sans-serif, system-ui, sans-serif; letter-spacing: -0.03em; }
    & p > span { grid-area: 1 / 1; justify-self: center; white-space: nowrap; }
    & p > span > span { display: inline-block; will-change: transform; }`)
  const slit = document.createElement('p'); el.append(slit)
  let at = 0
  roll(slit, TEXTS[0], 1)
  const { on, off } = listener()
  on(el, 'click', e => {
    const r = el.getBoundingClientRect(), sign = e.clientX - r.left > r.width / 2 ? 1 : -1
    at = (at + sign + TEXTS.length) % TEXTS.length
    roll(slit, TEXTS[at], sign)
  })
  return () => { off(); slit.remove(); drop() }
}
export default mount
