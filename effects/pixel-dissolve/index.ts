import * as THREE from 'three'
import type { Mount } from '../../src/types'
import { calm, chase, listener, loop } from '../../src/kit'
import { Glass } from '../glass-object/glass'
import { CELL, Dissolve } from './dissolve'

/** Places on the stage: x, y, size */
const PLACES = [[-3.6, 0.4, 0.6], [0, 0, 0.95], [3.6, -0.4, 0.5]] as const

const mount: Mount = el => {
  const gl = new THREE.WebGLRenderer({ antialias: true })
  gl.setPixelRatio(Math.min(devicePixelRatio, 1.5)); gl.setClearColor('#fff'); el.append(gl.domElement)
  el.style.cursor = 'pointer'
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 0.1, 60); cam.position.z = 14
  const glass = new Glass(), blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
  blank.needsUpdate = true; glass.uniforms.uBehind.value = blank; glass.uniforms.uWall.value = -17
  scene.add(glass.mesh)
  let n = 1
  const move = new Dissolve<number>(n), slow = calm()
  const size = () => {
    const w = el.clientWidth, h = el.clientHeight, k = gl.getPixelRatio()
    gl.setSize(w, h); glass.setSize(w * k, h * k); glass.uniforms.uCell.value = h * k * CELL
    cam.aspect = w / h; cam.updateProjectionMatrix()
  }
  const ro = new ResizeObserver(size); ro.observe(el)
  const { on, off } = listener()
  let px = 0
  on(el, 'click', e => { const r = el.getBoundingClientRect(); n = Math.min(2, Math.floor(((e.clientX - r.left) / r.width) * 3)); move.place = n })
  on(el, 'pointermove', e => { const r = el.getBoundingClientRect(); px = (e.clientX - r.left) / r.width - 0.5 })
  const stop = loop(el, (dt, t) => {
    glass.uniforms.uGone.value = move.step(dt)
    const [x, y, s] = PLACES[move.at], m = glass.mesh
    m.visible = move.gone < 1
    m.position.set(x, y + (slow ? 0 : Math.sin(t * 0.8) * 0.06), 0); m.scale.setScalar(s)
    m.rotation.set(0, chase(m.rotation.y, 0.5 + px + (slow ? 0 : t * 0.15), 4, dt), -0.34, 'XZY')
    glass.far(gl, cam)
    gl.setRenderTarget(null); gl.render(scene, cam)
  })
  return () => { stop(); off(); ro.disconnect(); glass.dispose(); blank.dispose(); gl.dispose(); gl.forceContextLoss(); gl.domElement.remove(); el.style.cursor = '' }
}
export default mount
