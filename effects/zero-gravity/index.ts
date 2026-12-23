import * as THREE from 'three'
import type { Mount } from '../../src/types'
import { calm, chase, listener, loop, Spring, style } from '../../src/kit'
import { picture } from '../../src/media'
import { Card, loadPicture } from '../card-helix/card'
import { onHelix, pose, wrap } from '../card-helix/helix'
import { Body, spreadOut } from './bodies'

const COUNT = 19

const mount: Mount = el => {
  const unstyle = style(el, `
    & { background: #fff; cursor: grab; touch-action: none; }
    & button { position: absolute; left: 50%; bottom: 32px; transform: translateX(-50%); padding: 10px 16px; background: #fff; color: #000; }`)
  const gl = new THREE.WebGLRenderer({ antialias: true })
  gl.setPixelRatio(Math.min(devicePixelRatio, 1.5)); el.append(gl.domElement)
  const button = Object.assign(document.createElement('button'), { textContent: 'Zero gravity' })
  button.setAttribute('aria-pressed', 'false'); el.append(button)
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 0.1, 60); cam.position.z = 14
  const quit = new AbortController(), p = pose(), ray = new THREE.Raycaster(), at = new THREE.Vector2()
  const room = new THREE.Color(), night = new Spring(0, 7)
  const items = Array.from({ length: COUNT }, (_, i) => {
    const c = new Card(), b = new Body(); scene.add(c.mesh); b.set(onHelix(wrap(i, COUNT), p))
    loadPicture(picture(i, 900), quit.signal).then(({ map, ratio }) => c.picture(map, ratio), () => {})
    return { c, b, show: 0, r: (i * 0.618) % 1 }
  })
  let w = 1, h = 1
  const size = () => { w = el.clientWidth; h = el.clientHeight; gl.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix() }
  const ro = new ResizeObserver(size); ro.observe(el)
  const { on, off } = listener()
  let free = false, held: (typeof items)[number] | null = null, x = 0
  const plane = (z: number) => { const k = Math.tan(Math.PI * 32 / 360) * (14 - z); return [at.x * k * cam.aspect, at.y * k] }
  let gx = 0, gy = 0
  on(button, 'click', () => {
    free = !free; button.setAttribute('aria-pressed', String(free)); night.goal = +free
    items.forEach(o => (free ? o.b.release(o.r) : o.b.tie(3.4 + o.r * 1.6)))
  })
  const aim = (e: PointerEvent) => { const r = el.getBoundingClientRect(); at.set(((e.clientX - r.left) / w) * 2 - 1, 1 - ((e.clientY - r.top) / h) * 2) }
  on(el, 'pointerdown', e => {
    if (!free || e.target === button) return
    aim(e); ray.setFromCamera(at, cam)
    const near = items.map(o => o.c.hit(ray.ray)), best = Math.min(...near)
    held = best < Infinity ? items[near.indexOf(best)] : null
    if (held) { held.b.held = true; const [px, py] = plane(held.b.p[2]); gx = held.b.p[0] - px; gy = held.b.p[1] - py; el.setPointerCapture(e.pointerId) }
  })
  on(el, 'pointermove', e => { aim(e); if (held && !e.buttons) drop() })
  const drop = () => { if (held) held.b.held = false; held = null }
  on(el, 'pointerup', drop); on(el, 'pointercancel', drop)
  const drift = calm() ? 0 : 0.25
  const stop = loop(el, dt => {
    if (!free) x += drift * dt
    night.step(dt)
    if (free) spreadOut(items.map(o => o.b), dt)
    items.forEach((o, i) => {
      if (o === held && free) { const [px, py] = plane(o.b.p[2]); o.b.hold(px + gx, py + gy, dt) }
      else if (o.b.free) o.b.float(dt, 5.6, 2.9, 2.4)
      else o.b.follow(onHelix(wrap(i - x, COUNT), p, 0), dt)
      o.show = chase(o.show, 1, 5, dt)
      o.c.place(o.b.p, o.show, night.x)
    })
    gl.setClearColor(room.setScalar(1 - night.x)); gl.render(scene, cam)
  })
  return () => {
    stop(); off(); ro.disconnect(); quit.abort(); items.forEach(o => o.c.dispose())
    gl.dispose(); gl.forceContextLoss(); gl.domElement.remove(); button.remove(); unstyle()
  }
}
export default mount
