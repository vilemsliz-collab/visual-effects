import type { Mount } from '../../src/types'
import { calm, clamp, listener, loop, mix, smooth, Spring, style } from '../../src/kit'
import { picture } from '../../src/media'

const N = 5
const SPREAD = 0.2                      // share of the full circle the cards use
const ACTIVE = 1.1, SIDE = 0.85         // scale in front and beside
const KICK = 0.07 * 0.4                 // speed one wheel notch adds, in cards per frame
const FRICTION = 0.9, SNAP = 0.02       // per frame at 60 fps
const TILT = 5                          // degrees
const BLUR = 25, HOLD = 0.6             // alone: neighbours blur first and fade only after this share of the way

const css = `
  & { background: linear-gradient(#f4f5f7, #e4e6ea); cursor: grab; touch-action: pan-y; user-select: none; }
  & .group { position: absolute; left: 50%; top: 50%; width: var(--w); aspect-ratio: 364 / 555; margin: calc(var(--w) * -.762) 0 0 calc(var(--w) * -.5); will-change: transform; }
  & .soft, & .card { position: absolute; inset: 0; }
  & .card { border-radius: calc(var(--w) * .11); background: #12131a center / cover; }`

const mount: Mount = el => {
  const unstyle = style(el, css)
  const cards = Array.from({ length: N }, (_, i) => {
    const group = document.createElement('div'), soft = document.createElement('div'), card = document.createElement('div')
    group.className = 'group'; soft.className = 'soft'; card.className = 'card'
    card.style.backgroundImage = `url("${picture(i * 2 + 1)}")`
    // The blur sits on an unclipped wrapper. On the rounded card itself its edge would stay sharp.
    soft.append(card); group.append(soft); el.append(group)
    return { group, soft, blur: 0 }
  })

  let w = 1, h = 1, pos = 0, speed = 0, target: number | null = null, solo = false
  const alone = new Spring(0, 9), tiltX = new Spring(0, 14), tiltY = new Spring(0, 14)
  const ro = new ResizeObserver(() => { w = el.clientWidth || 1; h = el.clientHeight || 1; el.style.setProperty('--w', `${Math.min(w * 0.7, h * 0.4)}px`) })
  ro.observe(el)
  /** Shortest way round from the current place to card i */
  const offset = (i: number) => { const d = (((i - pos) % N) + N) % N; return d > N / 2 ? d - N : d }

  const { on, off } = listener()
  let down = false, x = 0, moved = 0
  on(el, 'wheel', e => {
    e.preventDefault(); target = null
    const d = e.deltaX + e.deltaY
    speed += Math.sign(d) * Math.min(1, Math.abs(d) / 100) * KICK
  }, { passive: false })
  on(el, 'pointerdown', e => { down = true; x = e.clientX; moved = 0; speed = 0; target = null; el.setPointerCapture(e.pointerId) })
  on(el, 'pointermove', e => {
    const r = el.getBoundingClientRect(), still = calm() || solo
    tiltY.goal = still ? 0 : ((e.clientX - r.left) / w - 0.5) * 2 * TILT
    tiltX.goal = still ? 0 : ((e.clientY - r.top) / h - 0.5) * 2 * TILT
    if (!down) return
    const step = (x - e.clientX) / (w * 0.36)
    x = e.clientX; moved += Math.abs(step); pos += step; speed = speed * 0.5 + step * 0.5
  })
  on(el, 'pointerup', e => {
    down = false
    if (moved > 0.02) return
    const r = el.getBoundingClientRect(), at = (e.clientX - r.left - w / 2) / Math.min(w * 0.7, h * 0.4)
    if (Math.abs(at) < 0.6) solo = !solo
    else target = Math.round(pos) + Math.sign(at)
  })
  on(el, 'pointercancel', () => { down = false })
  on(el, 'pointerleave', () => { tiltX.goal = tiltY.goal = 0 })

  const stop = loop(el, dt => {
    const f = dt * 60
    if (!down) {
      speed *= FRICTION ** f; pos += speed * f
      // The pull towards the nearest card fades in as the glide dies, so there is no jerk before it lands.
      const grip = 1 - smooth(0, 0.02, Math.abs(speed))
      pos += ((target ?? Math.round(pos)) - pos) * Math.min(1, (target === null ? SNAP : 0.08) * grip * f * (calm() ? 8 : 1))
    }
    alone.goal = solo ? 1 : 0; const s = clamp(alone.step(dt))
    tiltX.step(dt); tiltY.step(dt)
    el.style.perspective = `${w * 1.333}px`
    cards.forEach((c, i) => {
      const o = offset(i), far = Math.abs(o), near = smooth(0, 1, far), a = o * (Math.PI * 2 / N) * SPREAD, r = w * 1.5
      c.group.style.transform = `translate3d(${Math.sin(a) * r}px,0,${(Math.cos(a) - 1) * r}px) scale(${mix(ACTIVE, SIDE, near)})`
      // The card on its way in always lies above the one on its way out.
      c.group.style.zIndex = String(Math.round((1 - far / N) * 1000) + (far < 0.5 ? 10000 : 0))
      c.blur += (s * near * BLUR - c.blur) * (1 - 0.5 ** f)
      c.soft.style.filter = c.blur > 0.3 ? `blur(${Math.round(c.blur)}px)` : ''
      c.soft.style.opacity = String(mix(1, 1 - smooth(HOLD, 1, far), s))
      c.soft.style.transform = far < 0.5 ? `perspective(${w * 1.333}px) rotateX(${-tiltX.x}deg) rotateY(${tiltY.x}deg)` : ''
    })
  })
  return () => {
    stop(); off(); ro.disconnect(); unstyle(); cards.forEach(c => c.group.remove())
    el.style.removeProperty('--w'); el.style.perspective = ''
  }
}
export default mount
