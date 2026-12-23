import type { Mount } from '../../src/types'
import { calm, clamp, listener, loop, smooth, style } from '../../src/kit'
import { pictures } from '../../src/media'

const DISSOLVE = 0.9            // seconds a picture takes to appear or to go, however fast the scroll
const LENS = 900                // camera distance in pixels
const SLOTS = 10, STEP = 190    // cards, and the depth between two of them
const NEAR = 260, FAR = 1000    // between these depths a picture should be seen

/** A card that has passed the viewer slows down, so it can dissolve in its own time. */
const approach = (z: number) => (z < 240 ? z : 240 + 160 * (1 - Math.exp((240 - z) / 160)))

const mount: Mount = el => {
  const unstyle = style(el, `
    & { background: #101318; }
    & img { position: absolute; left: 50%; top: 50%; width: 34%; aspect-ratio: 16 / 9; margin: -9.56% 0 0 -17%; object-fit: cover; border-radius: 10px; will-change: transform, opacity; opacity: 0; }`)
  const urls = pictures(900), ready = new Set<string>()
  let gone = false
  urls.forEach(url => { const img = new Image(); img.src = url; img.decode().then(() => { if (!gone) ready.add(url) }, () => {}) })

  const cards = Array.from({ length: SLOTS }, (_, home) => {
    const img = new Image(); img.alt = ''; img.draggable = false; el.append(img)
    return { home, cell: NaN, seen: 0, url: '', img }
  })

  let cam = 0, speed = 0, w = 1, h = 1
  const ro = new ResizeObserver(() => { w = el.clientWidth; h = el.clientHeight }); ro.observe(el)
  const { on, off } = listener()
  on(el, 'wheel', e => { e.preventDefault(); speed = clamp(speed + e.deltaY * 2.6, -1000, 1000) }, { passive: false })

  const drift = calm() ? 0 : 50
  const stop = loop(el, dt => {
    speed *= Math.exp(-2.6 * dt); cam += (speed + drift) * dt
    for (const c of cards) {
      // Where this card belongs now: the copy of its home nearest to the middle of the visible stretch
      const cell = c.home + SLOTS * Math.round((-(cam + (FAR - NEAR) / 2) / STEP - c.home) / SLOTS)
      // It goes there, and changes its picture, only when it is out of sight.
      if (cell !== c.cell && c.seen === 0) {
        c.cell = cell
        const url = urls[((cell * 5) % urls.length + urls.length) % urls.length]
        if (url !== c.url) c.img.src = c.url = url
      }
      const z = approach(c.cell * STEP + cam), k = LENS / (LENS - z)
      // Depth decides whether a card should be seen. Time decides how it gets there.
      const due = cell === c.cell && z < NEAR && z > -FAR && ready.has(c.url)
      c.seen = clamp(c.seen + (due ? dt : -dt) / DISSOLVE)
      const a = c.cell * 2.4, x = Math.cos(a) * w * 0.33 * k, y = Math.sin(a) * h * 0.34 * k
      const s = c.img.style
      s.opacity = String(smooth(0, 1, c.seen)); s.zIndex = String(Math.round(z) + 9999)
      s.transform = `translate3d(${x}px,${y}px,0) scale(${k})`
      s.filter = `brightness(${0.35 + 0.65 * smooth(-FAR, -60, z)})`
    }
  })
  return () => { gone = true; stop(); off(); ro.disconnect(); unstyle(); cards.forEach(c => c.img.remove()) }
}
export default mount
