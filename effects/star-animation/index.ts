import type { Mount } from '../../src/types'
import { calm, listener, loop, mix, style } from '../../src/kit'

const COLOURS = ['#ffb02e', '#ff5f6d', '#ff5f6d', '#ff8a3d', '#ff8a3d', '#ffb02e', '#ff5f6d', '#ff8a3d', '#ff5f6d']
const SMALL = 4   // the colour is drawn this many times smaller and scaled up: a sixteenth of the blurring

const css = `
  & { background: #fff; }
  & .colour { position: absolute; left: 0; top: 0; width: ${100 / SMALL}%; height: ${100 / SMALL}%; overflow: hidden; transform: scale(${SMALL}); transform-origin: 0 0; filter: blur(calc(var(--r) * .28)); }
  & .colour i { position: absolute; left: 0; top: 0; width: calc(var(--r) * 2); height: calc(var(--r) * 2); border-radius: 50%; will-change: transform; }
  & .fade { position: absolute; inset: 0; background: linear-gradient(#fff, #fff0 55%); }
  & svg { position: absolute; inset: 0; width: 100%; height: 100%; }`

/** Loose spring: it swings past its goal a little, which is what makes the colour feel heavy. */
const spring = (k: number, damping: number) => {
  let x = 0, v = 0
  return { goal: 0, set(value: number) { x = this.goal = value; v = 0 }, step(dt: number) { v += (-k * (x - this.goal) - damping * v) * dt; return x += v * dt } }
}

const mount: Mount = el => {
  const unstyle = style(el, css)
  el.innerHTML = `<div class="colour">${COLOURS.map(c => `<i style="background:${c}"></i>`).join('')}</div><div class="fade"></div>
    <svg viewBox="0 0 500 500" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path fill="#fff" stroke-width="22" d="M250 160 L272 228 L340 250 L272 272 L250 340 L228 272 L160 250 L228 228Z"/>
      <path d="M336 308v32M320 324h32M118 306Q-20 382-200 520M382 182Q520 120 700 70M560 250Q380 370 372 470T480 600"/></svg>`
  const dots = [...el.querySelectorAll<HTMLElement>('.colour i')]

  let w = 1, h = 1, r = 1, placed = false, hover: { x: number; y: number } | null = null
  const midX = spring(3, 1.6), midY = spring(3, 1.6)
  const spots = dots.map(() => ({ x: spring(2.5, 1.4), y: spring(2.5, 1.4), next: 0 }))
  const ro = new ResizeObserver(() => {
    w = el.clientWidth || 1; h = el.clientHeight || 1; r = Math.sqrt(w * h) * 0.3 / SMALL
    el.style.setProperty('--r', `${r}px`)
    if (placed) return
    placed = true
    midX.set(w / 2); midY.set(h / 2)
    spots.forEach((s, i) => { s.x.set(Math.cos(i * 0.7) * w * 0.2); s.y.set(Math.sin(i * 0.7) * h * 0.2) })
  })
  ro.observe(el)
  const { on, off } = listener()
  on(el, 'pointermove', e => { const b = el.getBoundingClientRect(); hover = { x: e.clientX - b.left, y: e.clientY - b.top } })
  on(el, 'pointerleave', () => { hover = null })

  const still = calm()
  const stop = loop(el, (dt, t) => {
    // The middle of the colour leans 65% of the way to the pointer.
    midX.goal = still || !hover ? w / 2 : mix(w / 2, hover.x, 0.65)
    midY.goal = still || !hover ? h / 2 : mix(h / 2, hover.y, 0.65)
    const x = midX.step(dt), y = midY.step(dt), swell = 0.31 + Math.sin(t * 0.7 + 0.7) * 0.06
    spots.forEach((s, i) => {
      // Every spot picks a new place now and then, each in its own time.
      if (!still && t > s.next) { s.x.goal = (Math.random() - 0.5) * 2 * swell * w; s.y.goal = (Math.random() - 0.5) * 2.4 * swell * h; s.next = t + 6 + Math.random() * 9 }
      dots[i].style.transform = `translate3d(${(x + s.x.step(dt)) / SMALL - r}px,${(y + s.y.step(dt)) / SMALL - r}px,0)`
    })
  })
  return () => { stop(); off(); ro.disconnect(); unstyle(); el.style.removeProperty('--r'); el.replaceChildren() }
}
export default mount
