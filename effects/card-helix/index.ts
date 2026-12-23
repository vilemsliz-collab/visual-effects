import * as THREE from 'three'
import type { Mount } from '../../src/types'
import { chase, listener, loop } from '../../src/kit'
import { picture } from '../../src/media'
import { Card, loadPicture } from './card'
import { Flow, onHelix, pose, wrap } from './helix'

const COUNT = 19

const mount: Mount = el => {
  const gl = new THREE.WebGLRenderer({ antialias: true })
  gl.setPixelRatio(Math.min(devicePixelRatio, 1.5)); gl.setClearColor('#fff')
  el.append(gl.domElement); el.style.cursor = 'grab'; el.style.touchAction = 'none'
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 0.1, 60); cam.position.z = 14
  const quit = new AbortController(), p = pose(), flow = new Flow()
  const cards = Array.from({ length: COUNT }, (_, i) => {
    const c = new Card()
    scene.add(c.mesh)
    loadPicture(picture(i, 900), quit.signal).then(({ map, ratio }) => c.picture(map, ratio), () => {})
    return { c, show: 0 }
  })
  const size = () => { const w = el.clientWidth, h = el.clientHeight; gl.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix() }
  const ro = new ResizeObserver(size); ro.observe(el)

  const { on, off } = listener()
  let last = 0
  on(el, 'wheel', e => { e.preventDefault(); flow.push(e.deltaY / 260) }, { passive: false })
  on(el, 'pointerdown', e => { el.setPointerCapture(e.pointerId); flow.held = true; last = e.clientX - e.clientY; flow.x.goal = flow.x.x; el.style.cursor = 'grabbing' })
  on(el, 'pointermove', e => { if (flow.held && !e.buttons) drop(); if (!flow.held) return; const at = e.clientX - e.clientY; flow.push((last - at) / 330); last = at })
  const drop = () => { if (flow.held) flow.release(); el.style.cursor = 'grab' }
  on(el, 'pointerup', drop); on(el, 'pointercancel', drop)

  const stop = loop(el, dt => {
    const x = flow.step(dt)
    cards.forEach((o, i) => {
      const n = wrap(i - x, COUNT)
      o.show = chase(o.show, 1, 5, dt)
      o.c.place(onHelix(n, p, flow.speed), o.show)
    })
    gl.render(scene, cam)
  })
  return () => {
    stop(); off(); ro.disconnect(); quit.abort(); cards.forEach(o => o.c.dispose())
    gl.dispose(); gl.forceContextLoss(); gl.domElement.remove(); el.style.cursor = el.style.touchAction = ''
  }
}
export default mount
