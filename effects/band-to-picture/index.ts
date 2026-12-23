import type { Mount } from '../../src/types'
import { calm, clamp, loop, mix, Spring, style } from '../../src/kit'
import { picture, RATIO } from '../../src/media'

const CLOSED = 0.17   // height of a closed layer, share of the stage
const THIN = 0.07     // the same under an open one
const STEP = 1.5      // stage heights of scrolling per layer
const MOVE = 0.7      // share of a step that moves, the rest is a pause
const SETTLE = 0.18   // seconds without scrolling before a half-open layer finishes
const RATE = 9

/** Which part of the picture a closed layer shows, and the column (`edge`) where its pixels run out */
const LAYERS = [
  { i: 0, left: 0.02, edge: 0.22, top: 0.2, bottom: 0.8 },
  { i: 9, left: 0.08, edge: 0.5, top: 0.1, bottom: 0.6 },
  { i: 3, left: 0, edge: 0.3, top: 0, bottom: 0.5 },
]

const quint = (t: number) => t * t * t * (t * (6 * t - 15) + 10)
const part = (t: number, from: number, to: number) => quint(clamp((t - from) / (to - from)))
const ease = (s: number) => { const n = Math.floor(s); return n + part(s - n, (1 - MOVE) / 2, (1 + MOVE) / 2) }

const mount: Mount = el => {
  const n = LAYERS.length
  const drop = style(el, `
    & .scroll { position: absolute; inset: 0; overflow-y: auto; overscroll-behavior: contain; background: #f1f3f0; }
    & .run { height: ${(1 + n * STEP) * 100}%; }
    & canvas { position: sticky; top: 0; display: block; }`)
  const scroll = Object.assign(document.createElement('div'), { className: 'scroll', tabIndex: 0 })
  const run = Object.assign(document.createElement('div'), { className: 'run' }), canvas = document.createElement('canvas'), ctx = canvas.getContext('2d')!
  run.append(canvas); scroll.append(run); el.append(scroll)
  const pics = LAYERS.map(l => Object.assign(new Image(), { src: picture(l.i, 1600) }))
  let W = 0, H = 1
  const ro = new ResizeObserver(() => {
    const d = Math.min(devicePixelRatio, 2)
    W = scroll.clientWidth; H = el.clientHeight
    canvas.width = W * d; canvas.height = H * d; canvas.style.width = `${W}px`; canvas.style.height = `${H}px`
    ctx.setTransform(d, 0, 0, d, 0, 0)
  })
  ro.observe(el)

  const open = new Spring(0, RATE)
  let last = 0, quiet = 0
  const stop = loop(el, dt => {
    const s = clamp(scroll.scrollTop / (STEP * H), 0, n), e = ease(s)
    if (s !== last) { open.goal = s > last ? Math.max(open.goal, e) : Math.min(open.goal, e); last = s; quiet = 0 }
    else if ((quiet += dt) > SETTLE) open.goal = Math.round(e)
    if (calm()) { open.x = Math.round(open.goal); open.v = 0 } else open.step(dt)

    const shut = mix(CLOSED, THIN, clamp(open.x)) * H, full = Math.min(H * (1 - 2 * THIN) - 48, (W * 0.7) / RATIO)
    ctx.fillStyle = '#f1f3f0'; ctx.fillRect(0, 0, W, H)
    LAYERS.forEach((l, i) => {
      const im = pics[i], o = clamp(open.x - i)
      const y = mix(H - (n - i) * shut, 0, part(o, 0, 0.78)), room = H - (n - i - 1) * shut - y
      ctx.fillStyle = '#f1f3f0'; ctx.fillRect(0, y, W, room)
      if (!im.complete || !im.naturalWidth) return
      // 1. The band fills whatever room its layer has: stripes become a field of colour.
      const pad = 24 * o, h = clamp(room - 2 * pad, 0, Math.max(full, shut)), grow = clamp((h - shut) / (full - shut))
      const left = mix(l.left, 0, grow), top = mix(l.top, 0, grow), bottom = mix(l.bottom, 1, grow)
      // 2. The column walks to the end of the picture, and the stretched pixels run back into it.
      const edge = mix(l.edge, 1, part(o, 0.46, 0.98)), x = mix(W * 0.3, 24, part(o, 0.2, 0.6)), end = mix(W, 24 + full * RATIO, part(o, 0.56, 1))
      const iw = im.naturalWidth, ih = im.naturalHeight, cut = x + (edge - left) * (h / (bottom - top)) * RATIO
      if (end > cut) ctx.drawImage(im, clamp(edge * iw - 1, 0, iw - 1), top * ih, 1, (bottom - top) * ih, cut - 0.5, y + pad, end - cut + 0.5, h)
      ctx.drawImage(im, left * iw, top * ih, (edge - left) * iw, (bottom - top) * ih, x, y + pad, cut - x, h)
    })
  })
  return () => { stop(); ro.disconnect(); scroll.remove(); drop() }
}
export default mount
