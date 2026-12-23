import type { Mount } from '../../src/types'
import { calm, listener, loop, mix, Spring, style } from '../../src/kit'
import { picture } from '../../src/media'

const RATE = 10.5  // stiffness of the one spring
const RADIUS = 10

const css = `
  & { background: #101318; color: #e9edf3; }
  & button { display: block; padding: 0; }
  & .wall { position: absolute; inset: 0; display: grid; grid-template-columns: repeat(4, 17%); gap: 6% 5%; place-content: center; }
  & .wall button { aspect-ratio: 16 / 9; border-radius: ${RADIUS}px; background: #1a1f27 center / cover; }
  & .page { position: absolute; inset: 0; overflow-y: auto; padding: 32px max(32px, 12%); background: #0b0d11; opacity: 0; visibility: hidden; transition: opacity 240ms cubic-bezier(.23, 1, .32, 1), visibility 0s 240ms; }
  & .page.open { opacity: 1; visibility: visible; transition-delay: 0s; }
  & .hero { aspect-ratio: 16 / 9; border-radius: ${RADIUS}px; background: center / cover; }
  & .line { height: 12px; margin-top: 16px; border-radius: 6px; background: #1a1f27; }
  & .close { position: absolute; top: 24px; right: 24px; padding: 10px 16px; border-radius: ${RADIUS}px; background: #1a1f27; opacity: 0; visibility: hidden; }
  & .page.open + .close { opacity: 1; visibility: visible; }
  & .flyer { position: absolute; left: 0; top: 0; background: center / cover; transform-origin: 0 0; pointer-events: none; will-change: transform; }`

const mount: Mount = el => {
  const unstyle = style(el, css)
  el.innerHTML = `<div class="wall"></div><div class="page" inert><div class="hero"></div><div class="line" style="width:62%"></div><div class="line" style="width:48%"></div><div class="line" style="width:55%"></div></div><button class="close">Close</button>`
  const [wall, page, hero, close] = ['.wall', '.page', '.hero', '.close'].map(s => el.querySelector<HTMLElement>(s)!)
  const thumbs = Array.from({ length: 12 }, (_, i) => {
    const b = document.createElement('button')
    b.style.backgroundImage = `url("${picture(i)}")`; b.setAttribute('aria-label', `Open picture ${i + 1}`)
    wall.append(b)
    return b
  })
  const { on, off } = listener()

  /** The travelling picture. p = 0 on the wall, p = 1 in the page. Only the goal ever changes. */
  let flight: { from: HTMLElement; box: HTMLElement; p: Spring } | null = null
  let from: HTMLElement | null = null

  const land = () => {
    if (!flight) return
    flight.from.style.visibility = hero.style.visibility = ''
    const { box, p } = flight
    flight = null
    // What lies underneath may differ a little (a film on another frame): melt into it.
    if (p.still) box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, easing: 'ease' }).onfinish = () => box.remove()
    else box.remove()
  }
  const fly = (thumb: HTMLElement, goal: 0 | 1) => {
    if (flight && flight.from !== thumb) land()
    if (calm()) return
    if (!flight) {
      const box = document.createElement('div')
      box.className = 'flyer'; box.style.backgroundImage = thumb.style.backgroundImage
      el.append(box)
      flight = { from: thumb, box, p: new Spring(1 - goal, RATE) }
      thumb.style.visibility = hero.style.visibility = 'hidden'
    }
    flight.p.goal = goal
    draw()
  }
  const draw = () => {
    if (!flight) return
    // Both ends are measured on every frame, so either may move, scroll or resize meanwhile.
    const o = el.getBoundingClientRect(), a = flight.from.getBoundingClientRect(), b = hero.getBoundingClientRect(), p = flight.p.x
    const w = mix(a.width, b.width, p), h = mix(a.height, b.height, p), s = flight.box.style
    s.width = `${b.width}px`; s.height = `${b.height}px`
    s.transform = `translate3d(${mix(a.x, b.x, p) - o.x}px,${mix(a.y, b.y, p) - o.y}px,0) scale(${w / b.width},${h / b.height})`
    // The box is scaled, its corners should not look scaled.
    s.borderRadius = `${RADIUS * b.width / w}px / ${RADIUS * b.height / h}px`
  }

  thumbs.forEach(thumb => on(thumb, 'click', () => {
    from = thumb
    hero.style.backgroundImage = thumb.style.backgroundImage
    page.scrollTop = 0; page.classList.add('open'); page.inert = false
    fly(thumb, 1)
  }))
  on(close, 'click', () => {
    page.classList.remove('open'); page.inert = true
    // Fly home only from a picture that is actually in view.
    const r = hero.getBoundingClientRect(), o = el.getBoundingClientRect()
    if (from && r.bottom > o.top + r.height * 0.4) fly(from, 0)
    else land()
  })
  const stop = loop(el, dt => {
    if (!flight) return
    flight.p.step(dt); draw()
    if (flight.p.still) land()
  })
  return () => { stop(); off(); unstyle(); el.replaceChildren() }
}
export default mount
