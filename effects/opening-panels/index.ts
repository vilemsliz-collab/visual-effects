import type { Mount } from '../../src/types'
import { calm, clamp, listener, loop, Spring, style } from '../../src/kit'
import { picture } from '../../src/media'

const SPINE = 72     // px, the part of a panel that is always visible
const STEP = 1.1     // stage heights of scrolling per panel
const MOVE = 0.56    // share of a step in which a panel moves; the rest is a pause
const SETTLE = 0.22  // seconds without scrolling before it comes to rest on a whole panel
const RATE = 11

const quint = (t: number) => t * t * t * (t * (6 * t - 15) + 10)
/** Scroll position in steps -> open position, with a pause on every whole number */
const ease = (s: number) => { const n = Math.floor(s); return n + quint(clamp((s - n - (1 - MOVE) / 2) / MOVE)) }

const mount: Mount = el => {
  const n = 4, inks = ['#101311', '#1c2420', '#26312b', '#303d36']
  const drop = style(el, `
    & .scroll { position: absolute; inset: 0; overflow-y: auto; overscroll-behavior: contain; }
    & .run { height: ${(1 + (n - 1) * STEP) * 100}%; }
    & .stage-in { position: sticky; top: 0; overflow: clip; }
    & .panel { position: absolute; inset: 0; will-change: transform; color: #eef1ec; }
    & .panel button { position: absolute; inset: 0 auto 0 0; width: ${SPINE}px; border-right: 1px solid #ffffff1f; }
    & .panel button span { writing-mode: vertical-rl; font-size: 20px; }
    & .page { position: absolute; inset: 0 auto 0 ${SPINE}px; display: grid; place-items: center; }
    & .page img { width: min(78%, 900px); aspect-ratio: 16/9; }`)
  const scroll = Object.assign(document.createElement('div'), { className: 'scroll', tabIndex: 0 })
  const run = Object.assign(document.createElement('div'), { className: 'run' })
  const stage = Object.assign(document.createElement('div'), { className: 'stage-in' })
  const { on, off } = listener()
  let w = 0, h = 1
  const panels = inks.map((ink, i) => {
    const p = Object.assign(document.createElement('div'), { className: 'panel' }); p.style.background = ink
    const spine = document.createElement('button'); spine.innerHTML = `<span>Panel ${i + 1}</span>`
    const page = Object.assign(document.createElement('div'), { className: 'page' })
    page.append(Object.assign(new Image(), { src: picture(i * 3, 1200), alt: '' }))
    p.append(spine, page); stage.append(p)
    on(spine, 'click', () => scroll.scrollTo({ top: i * STEP * h, behavior: calm() ? 'auto' : 'smooth' }))
    return { p, page }
  })
  run.append(stage); scroll.append(run); el.append(scroll)
  const ro = new ResizeObserver(() => {
    w = el.clientWidth; h = el.clientHeight; stage.style.height = `${h}px`
    panels.forEach(x => { x.page.style.width = `${w - SPINE * n}px` })
  })
  ro.observe(el)

  const open = new Spring(0, RATE)
  let last = 0, quiet = 0
  const stop = loop(el, dt => {
    const s = clamp(scroll.scrollTop / (STEP * h), 0, n - 1), e = ease(s)
    if (s !== last) {
      // Only ever onwards in the direction of travel, also after it has settled by itself.
      open.goal = s > last ? Math.max(open.goal, e) : Math.min(open.goal, e)
      last = s; quiet = 0
    } else if ((quiet += dt) > SETTLE) open.goal = Math.round(e)
    if (calm()) { open.x = Math.round(open.goal); open.v = 0 } else open.step(dt)
    const room = w - SPINE * n
    let x = 0
    panels.forEach(({ p, page }, i) => {
      // Nothing changes its size: a panel is simply covered by the next one sliding over it.
      p.style.transform = `translate3d(${x}px,0,0)`
      const mine = clamp(1 - Math.abs(open.x - i))
      page.style.transform = `translate3d(${(1 - mine) * (open.x > i ? -56 : 56)}px,0,0)`
      x += SPINE + room * mine
    })
  })
  return () => { stop(); off(); ro.disconnect(); scroll.remove(); drop() }
}
export default mount
