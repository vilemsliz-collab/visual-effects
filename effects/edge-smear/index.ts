import * as THREE from 'three'
import type { Mount } from '../../src/types'
import { calm, chase, clamp, listener, loop } from '../../src/kit'
import { picture } from '../../src/media'
import { Card, loadPicture } from '../card-helix/card'
import { pose } from '../card-helix/helix'
import { Smear } from './smear'

const mount: Mount = el => {
  const gl = new THREE.WebGLRenderer()
  gl.setPixelRatio(Math.min(devicePixelRatio, 1.5)); gl.setClearColor('#fff'); el.append(gl.domElement)
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 0.1, 60); cam.position.z = 14
  const smear = new Smear(), quit = new AbortController(), p = pose()
  const cards = Array.from({ length: 9 }, (_, i) => {
    const c = new Card(5); scene.add(c.mesh)
    loadPicture(picture(i, 900), quit.signal).then(({ map, ratio }) => c.picture(map, ratio), () => {})
    return c
  })
  const size = () => {
    const w = el.clientWidth, h = el.clientHeight, k = gl.getPixelRatio()
    gl.setSize(w, h); smear.setSize(w * k, h * k); cam.aspect = w / h; cam.updateProjectionMatrix()
  }
  const ro = new ResizeObserver(size); ro.observe(el)
  const { on, off } = listener()
  let y = 0, goal = 0, v = 0
  on(el, 'wheel', e => { e.preventDefault(); goal += e.deltaY * 0.006 }, { passive: false })
  const drift = calm() ? 0 : 0.35
  const stop = loop(el, dt => {
    goal += drift * dt
    const next = chase(y, goal, 6, dt)
    v = chase(v, (next - y) / dt, 8, dt); y = next
    cards.forEach((c, i) => {
      p[0] = ((i % 3) - 1) * 3.9; p[2] = (i % 2) * -0.8; p[6] = 1; p[7] = 0.1
      p[1] = ((((Math.floor(i / 3) * 3.6 + (i % 3) * 1.1 + y) % 10.8) + 10.8) % 10.8) - 5.4
      c.place(p, 1)
    })
    smear.shear.value = clamp(v * 0.006, -0.06, 0.06)
    gl.setRenderTarget(smear.target); gl.render(scene, cam); smear.draw(gl)
  })
  return () => {
    stop(); off(); ro.disconnect(); quit.abort(); cards.forEach(c => c.dispose()); smear.dispose()
    gl.dispose(); gl.forceContextLoss(); gl.domElement.remove()
  }
}
export default mount
