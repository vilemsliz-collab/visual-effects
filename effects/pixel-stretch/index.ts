import type { Mount } from '../../src/types'
import { calm, chase, clamp, listener, loop, Spring, style } from '../../src/kit'
import { picture } from '../../src/media'

const CROSSING = 44   // seconds for one walk across the picture and back
const REACH = 0.86    // how much of the picture's width is walked, centred
const PULL = 0.05     // how much picture shows while the column moves: share of its width per width/second
const MOST = 0.12
const FADE = 5        // rate at which one picture melts into the next

const mount: Mount = el => {
  const drop = style(el, `
    & { background: #101311; cursor: crosshair; }
    & .pic { position: absolute; left: 4%; top: 50%; width: 46%; aspect-ratio: 16/9; translate: 0 -50%; }
    & img { position: absolute; inset: 0; width: 100%; height: 100%; }
    & .mark { position: absolute; top: -14px; bottom: -14px; left: 0; width: 1px; background: #fff; box-shadow: 0 0 0 .5px #0008; }
    & canvas { position: absolute; right: 0; top: 0; width: 42%; height: 100%; }`)
  const box = Object.assign(document.createElement('div'), { className: 'pic' })
  const mark = Object.assign(document.createElement('div'), { className: 'mark' })
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d')!
  const pics = [0, 9, 3, 6].map(i => Object.assign(new Image(), { src: picture(i, 1200), alt: '' }))
  const shown = pics.map((_, i) => (i ? 0 : 1) as number)
  box.append(...pics, mark); el.append(box, canvas)

  let now = 0, w = 0, width = 0, t = 0
  const ro = new ResizeObserver(() => {
    const d = Math.min(devicePixelRatio, 2)
    canvas.width = canvas.clientWidth * d; canvas.height = canvas.clientHeight * d
    width = box.clientWidth; w = canvas.width
  })
  ro.observe(el)

  const column = new Spring(0.5, 7)
  let pointed = false
  const { on, off } = listener()
  on(box, 'pointermove', e => { pointed = true; const r = box.getBoundingClientRect(); column.goal = clamp((e.clientX - r.left) / r.width) })
  on(box, 'pointerleave', () => { pointed = false })
  on(el, 'click', () => { now = (now + 1) % pics.length })

  const still = calm()
  const stop = loop(el, dt => {
    if (!pointed && !still) { t += dt; column.goal = 0.5 + Math.sin(t / CROSSING * Math.PI * 2) * REACH / 2 }
    const u = column.step(dt)
    // At rest exactly one column is pulled out. On the move a little of the picture shows, like a smear.
    const span = Math.min(MOST, Math.abs(column.v) * PULL)
    let ground = true
    pics.forEach((im, i) => {
      shown[i] = chase(shown[i], i === now ? 1 : 0, FADE, dt)
      im.style.opacity = String(shown[i])
      if (shown[i] < 0.004 || !im.complete || !im.naturalWidth || !w) return
      const W = im.naturalWidth, cut = Math.max(1, span * W)
      ctx.globalAlpha = ground ? 1 : shown[i]; ground = false
      ctx.drawImage(im, clamp(u * W - cut / 2, 0, W - cut), 0, cut, im.naturalHeight, 0, 0, w, canvas.height)
    })
    mark.style.transform = `translate3d(${u * width}px,0,0)`
  })
  return () => { stop(); off(); ro.disconnect(); box.remove(); canvas.remove(); drop() }
}
export default mount
