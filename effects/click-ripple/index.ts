import type { Mount } from '../../src/types'
import { calm, chase, clamp, listener, loop } from '../../src/kit'
import { picture, RATIO } from '../../src/media'
import { Screen, wall } from '../curved-screen/screen'

const LIFE = 2.2 // seconds until the ring has died out

const mount: Mount = el => {
  Object.assign(el.style, { background: '#1a1c18', cursor: 'pointer' })
  const stage = wall(el), screen = new Screen(picture(0, 1200))
  stage.scene.add(screen.mesh)
  const box = () => { const h = Math.min(stage.view.y * 0.78, (stage.view.x * 0.84) / RATIO); return { x: 0, y: 0, w: h * RATIO, h } }
  const hit = screen.u.uHit.value

  const { on, off } = listener()
  on(el, 'pointerdown', e => {
    if (calm()) return
    const r = el.getBoundingClientRect(), b = box()
    const x = (e.clientX - r.left - r.width / 2) / b.w + 0.5, y = (r.height / 2 - (e.clientY - r.top)) / b.h + 0.5
    if (x === clamp(x) && y === clamp(y)) hit.set(x, y, 0, 1)
  })
  const stop = loop(el, dt => {
    if (hit.w) { hit.z += dt; if (hit.z > LIFE) hit.w = 0 }
    screen.u.uAlpha.value = chase(screen.u.uAlpha.value, screen.ready ? 1 : 0, 5, dt)
    screen.place(box(), 0, stage.view); stage.draw()
  })
  return () => { stop(); off(); screen.dispose(); stage.stop(); el.removeAttribute('style') }
}
export default mount
