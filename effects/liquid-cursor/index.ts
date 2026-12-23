import type { Mount } from '../../src/types'
import { calm, chase, clamp, listener, loop, mix, style } from '../../src/kit'
import { picture } from '../../src/media'

const FREE = 48, OVER = 150            // size in the open, and over a picture (pixels)
const STRETCH = 0.32, FULL_SPEED = 18  // longest stretch, reached at this many pixels per frame
const WOBBLE = 0.1                     // how far each corner breathes
const BEND = 82                        // how far the picture underneath is displaced (pixels)

const css = `
  & { background: #eceef1; cursor: none; }
  & .pictures { position: absolute; inset: 0; display: grid; grid-template-columns: repeat(3, 26%); gap: 5%; place-content: center; }
  & .pictures > * { aspect-ratio: 4 / 3; border-radius: 16px; background: center / cover; }
  & .cursor { position: absolute; left: 0; top: 0; overflow: hidden; pointer-events: none; will-change: transform, width, height; border: 1px solid #1f2128; }`

const mount: Mount = el => {
  const unstyle = style(el, css), id = 'liquid' + Math.random().toString(36).slice(2, 8)
  el.innerHTML = `
    <svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="${id}" color-interpolation-filters="sRGB" x="-30%" y="-30%" width="160%" height="160%">
      <feTurbulence type="fractalNoise" baseFrequency="0.018 0.024" numOctaves="1" result="noise"/>
      <feDisplacementMap in="SourceGraphic" in2="noise" scale="0" xChannelSelector="R" yChannelSelector="G"/></filter></svg>
    <div class="pictures">${[0, 5, 2, 9, 4, 10].map(i => `<div data-liquid style="background-image:url('${picture(i)}')"></div>`).join('')}</div>
    <div class="cursor" hidden></div>`
  const noise = el.querySelector('feTurbulence')!, bend = el.querySelector('feDisplacementMap')!
  const cursor = el.querySelector<HTMLElement>('.cursor')!
  cursor.style.backdropFilter = `url(#${id})`

  let x = 0, y = 0, oldX = 0, oldY = 0, vx = 0, vy = 0, over = 0, stretch = 0, angle = 0, amount = 0, target = 0
  const { on, off } = listener()
  on(el, 'pointermove', e => {
    const r = el.getBoundingClientRect()
    x = e.clientX - r.left; y = e.clientY - r.top
    if (cursor.hidden) { cursor.hidden = false; oldX = x; oldY = y }
    target = (e.target as Element).closest('[data-liquid]') ? 1 : 0
  })
  on(el, 'pointerleave', () => { cursor.hidden = true })

  const still = calm()
  const stop = loop(el, (dt, t) => {
    if (cursor.hidden || dt <= 0) return
    const frames = dt * 60
    // The position is locked to the pointer: only the shape is soft.
    vx = chase(vx, (x - oldX) / frames, 12, dt); vy = chase(vy, (y - oldY) / frames, 12, dt); oldX = x; oldY = y
    const speed = Math.hypot(vx, vy)
    over = chase(over, target, 14, dt)
    stretch = chase(stretch, still ? 0 : clamp(speed / FULL_SPEED) * STRETCH, 13, dt)
    if (speed > 0.5) angle = Math.atan2(vy, vx)
    const size = mix(FREE, OVER, over), long = 1 + stretch, thin = 1 - stretch * 0.35
    cursor.style.width = cursor.style.height = `${size}px`
    cursor.style.transform = `translate(${x - size / 2}px,${y - size / 2}px) rotate(${angle}rad) scale(${long},${thin}) rotate(${-angle}rad)`
    // Four corners breathe at slightly different speeds, and the leading ones swell.
    cursor.style.borderRadius = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([cx, cy], i) => {
      const breathe = still ? 1 : 1 + WOBBLE * Math.sin(t * [0.72, 0.83, 0.67, 0.78][i] * 2 + i * 1.1)
      const lead = 1 + (cx * Math.cos(angle) + cy * Math.sin(angle)) * 0.7 * stretch * 0.6
      return `${50 * breathe * lead}%`
    }).join(' ')

    amount = chase(amount, target * BEND, 5, dt)
    // Changing a filter is costly: leave it alone while there is nothing to see.
    if (amount > 0.5) {
      bend.setAttribute('scale', (amount * (1 + stretch * 3)).toFixed(1))
      if (!still) noise.setAttribute('baseFrequency', `${(0.018 + Math.sin(t * 0.24) * 0.006).toFixed(4)} ${(0.023 + Math.cos(t * 0.31) * 0.005).toFixed(4)}`)
    } else bend.setAttribute('scale', '0')
  })
  return () => { stop(); off(); unstyle(); el.replaceChildren() }
}
export default mount
