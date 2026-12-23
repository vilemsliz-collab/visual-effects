import type { Mount } from '../../src/types'
import { calm, listener, loop, style } from '../../src/kit'

const LINES = ['Ink remembers', 'where it belongs']
const INK = '#151a21'
const DROPS = 32        // drops per letter height: more is finer, and slower
const REACH = 1.4       // how far the pointer pushes, in letter heights
const RETURN = 0.014    // pull back to its own place, per frame at 60 fps
const SPREAD = 0.2      // 0 tight, 1 loose: how much a stroke drags along and keeps moving

const mount: Mount = el => {
  // Blur melts the drops together, contrast cuts them sharp again: that is the whole liquid look.
  // The last layer turns black into the ink colour and leaves white alone.
  const unstyle = style(el, `
    & { background: #fff; touch-action: none; }
    & canvas { position: absolute; inset: 0; width: 100%; height: 100%; background: #fff; }
    & i { position: absolute; inset: 0; background: ${INK}; mix-blend-mode: lighten; pointer-events: none; }`)
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!
  el.append(canvas, document.createElement('i'))

  let w = 1, h = 1, font = 1, drops = new Float32Array(0), dirty = true
  const S = 7 // home x, home y, x, y, speed x, speed y, radius

  /** Write the words once, then put a drop on every filled point of a fine grid. */
  const build = () => {
    w = canvas.width = el.clientWidth || 1; h = canvas.height = el.clientHeight || 1
    const paper = new OffscreenCanvas(w, h).getContext('2d')!
    const face = (size: number) => { paper.font = `500 ${size}px ui-sans-serif, system-ui, sans-serif` }
    face(100)
    font = Math.min((w * 0.8) / Math.max(...LINES.map(l => paper.measureText(l).width)) * 100, h * 0.8 / LINES.length / 1.2)
    face(font); paper.textAlign = 'center'; paper.textBaseline = 'middle'
    LINES.forEach((line, i) => paper.fillText(line, w / 2, h / 2 + (i - (LINES.length - 1) / 2) * font * 1.2))
    const alpha = paper.getImageData(0, 0, w, h).data, step = Math.max(1, font / DROPS), list: number[] = []
    for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step)
      if (alpha[((y | 0) * w + (x | 0)) * 4 + 3] >= 150) list.push(x, y, x, y, 0, 0, step * 1.05 * (0.85 + Math.random() * 0.3))
    drops = new Float32Array(list); dirty = true
    canvas.style.filter = `blur(${Math.max(0.6, step * 0.75)}px) contrast(30)`
  }
  const ro = new ResizeObserver(build); ro.observe(el)

  let mx = -1e4, my = -1e4, oldX = mx, oldY = my
  const { on, off } = listener()
  on(el, 'pointermove', e => { const r = el.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; if (oldX < -1e3) { oldX = mx; oldY = my } })
  on(el, 'pointerleave', () => { mx = my = oldX = oldY = -1e4 })

  const damping = 0.76 + SPREAD * 0.2, push = 22 * (1 - SPREAD * 0.6) * 0.12, drag = SPREAD * 0.5
  const step = () => {
    const reach = font * REACH, dx = mx - oldX, dy = my - oldY
    let moving = false
    oldX = mx; oldY = my
    for (let o = 0; o < drops.length; o += S) {
      let vx = drops[o + 4], vy = drops[o + 5]
      const x = drops[o + 2], y = drops[o + 3], ax = x - mx, ay = y - my, d = Math.hypot(ax, ay)
      if (d < reach && d > 0.1) {
        const f = (1 - d / reach) ** 2
        vx += ax / d * f * push + dx * f * drag; vy += ay / d * f * push + dy * f * drag
      }
      vx = (vx + (drops[o] - x) * RETURN) * damping; vy = (vy + (drops[o + 1] - y) * RETURN) * damping
      drops[o + 2] = x + vx; drops[o + 3] = y + vy; drops[o + 4] = vx; drops[o + 5] = vy
      if (vx * vx + vy * vy > 5e-4) moving = true
    }
    return moving
  }

  const still = calm()
  let time = 0
  const stop = loop(el, dt => {
    // The rules above are per frame at 60 fps, so step exactly that often on any screen.
    for (time += dt; time >= 1 / 60; time -= 1 / 60) if (!still && step()) dirty = true
    if (!dirty) return
    dirty = false
    c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#000'; c.beginPath()
    for (let o = 0; o < drops.length; o += S) {
      const x = drops[o + 2], y = drops[o + 3], r = drops[o + 6]
      c.moveTo(x + r, y); c.arc(x, y, r, 0, 6.2832)
    }
    c.fill()
  })
  return () => { stop(); off(); ro.disconnect(); unstyle(); el.replaceChildren() }
}
export default mount
