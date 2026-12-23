import type { Mount } from '../../src/types'
import { calm, chase, clamp, listener, loop, mix, smooth, Spring } from '../../src/kit'
import { picture, RATIO } from '../../src/media'
import { reel } from '../curved-screen/index'
import { Screen, wall } from '../curved-screen/screen'

const COUNT = 12, COLS = 4, GAP = 16, SIDE = 48, TUNED = 5
const RATE = 5.5     // the switch, per second
const SPREAD = 0.45  // how much later the furthest picture leaves than the tuned one, as a share of the switch
const RADIUS = 0.92

const mount: Mount = el => {
  Object.assign(el.style, { background: '#1a1c18', cursor: 'pointer' })
  const stage = wall(el), ratios = Array<number>(COUNT).fill(RATIO), view = new Spring(0, RATE)
  const screens = ratios.map((_, i) => { const s = new Screen(picture(i)); stage.scene.add(s.mesh); return s })
  const { on, off } = listener()
  on(el, 'click', () => { view.goal = 1 - view.goal; if (calm()) view.x = view.goal })

  const stop = loop(el, dt => {
    view.step(dt)
    const { x: W, y: H } = stage.view
    const w = Math.min((W - 2 * SIDE - (COLS - 1) * GAP) / COLS, ((H - 2 * SIDE) / 3) * RATIO), h = w / RATIO
    const far = reel(TUNED, ratios, W, H)
    screens.forEach((s, i) => {
      const col = i % COLS, row = Math.floor(i / COLS)
      const near = { x: (col - (COLS - 1) / 2) * (w + GAP), y: (1 - row) * (h + GAP), w, h }
      // Each picture reads its own stretch of the one shared number, so the order holds in both directions.
      const late = (Math.abs(i - TUNED) / (COUNT - TUNED)) * SPREAD, t = smooth(0, 1, clamp((view.x - late) / (1 - SPREAD)))
      const b = far[i]
      s.place({ x: mix(near.x, b.x, t), y: mix(near.y, b.y, t), w: mix(near.w, b.w, t), h: mix(near.h, b.h, t) }, t / (W * RADIUS), stage.view)
      s.mesh.renderOrder = -Math.abs(i - TUNED)
      s.u.uAlpha.value = chase(s.u.uAlpha.value, s.ready ? 1 : 0, 5, dt)
    })
    stage.draw()
  })
  return () => { stop(); off(); screens.forEach(s => s.dispose()); stage.stop(); el.removeAttribute('style') }
}
export default mount
