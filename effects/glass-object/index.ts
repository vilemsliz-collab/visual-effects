import * as THREE from 'three'
import type { Mount } from '../../src/types'
import { calm, chase, listener, loop } from '../../src/kit'
import { picture, RATIO } from '../../src/media'
import { Glass } from './glass'

const mount: Mount = el => {
  const gl = new THREE.WebGLRenderer({ antialias: true })
  gl.setPixelRatio(Math.min(devicePixelRatio, 1.5)); gl.setClearColor('#fff')
  el.append(gl.domElement)
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 60); cam.position.z = 14
  const back = new THREE.Scene(), front = new THREE.Scene(), glass = new Glass()
  glass.mesh.scale.setScalar(0.95)
  front.add(glass.mesh)

  // Pictures drift past behind the glass.
  const load = new THREE.TextureLoader(), plane = new THREE.PlaneGeometry(7.2, 7.2 / RATIO)
  const cards = Array.from({ length: 6 }, (_, i) => {
    const map = load.load(picture(i + 6, 900)); map.colorSpace = THREE.SRGBColorSpace
    const m = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map }))
    m.position.set(0, 0, -2.6)
    back.add(m)
    return m
  })
  const behind = new THREE.WebGLRenderTarget(2, 2, { samples: 4, type: THREE.HalfFloatType })
  glass.uniforms.uBehind.value = behind.texture; glass.uniforms.uWall.value = -16.4
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { uBehind: { value: behind.texture } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: 'uniform sampler2D uBehind; varying vec2 vUv; void main() { gl_FragColor = texture2D(uBehind, vUv);\n#include <colorspace_fragment>\n}',
  }))
  paper.frustumCulled = false; paper.renderOrder = -1; front.add(paper)

  const size = () => {
    const w = el.clientWidth, h = el.clientHeight, k = gl.getPixelRatio()
    gl.setSize(w, h); behind.setSize(w * k, h * k); glass.setSize(w * k, h * k)
    glass.uniforms.uCell.value = h * k / 46
    cam.aspect = w / h; cam.updateProjectionMatrix()
  }
  const ro = new ResizeObserver(size); ro.observe(el)
  let px = 0, py = 0, spin = 0, x = 0
  const { on, off } = listener(), slow = calm()
  on(el, 'pointermove', e => {
    const r = el.getBoundingClientRect()
    px = (e.clientX - r.left) / r.width - 0.5; py = (e.clientY - r.top) / r.height - 0.5
  })
  on(el, 'wheel', e => { e.preventDefault(); spin += e.deltaY * 0.004 }, { passive: false })
  const stop = loop(el, (dt, t) => {
    const m = glass.mesh; m.rotation.order = 'XZY'
    if (!slow) { x += dt * 0.5; m.position.y = Math.sin(t * 0.7) * 0.08 }
    x += spin * dt * 3; spin = chase(spin, 0, 3, dt)
    m.rotation.x = chase(m.rotation.x, py * 0.5, 4, dt)
    m.rotation.z = chase(m.rotation.z, -0.34 - px * 0.3, 4, dt)
    m.rotation.y += (slow ? 0 : dt * 0.15) + spin * dt * 1.5
    cards.forEach((c, i) => { c.position.x = ((((i * 7.6 - x) % 45.6) + 45.6) % 45.6) - 22.8 })
    glass.far(gl, cam)
    gl.setRenderTarget(behind); gl.render(back, cam)
    gl.setRenderTarget(null); gl.render(front, cam)
  })
  return () => {
    stop(); off(); ro.disconnect()
    cards.forEach(c => { c.material.map?.dispose(); c.material.dispose() })
    plane.dispose(); paper.geometry.dispose(); paper.material.dispose(); behind.dispose(); glass.dispose()
    gl.dispose(); gl.forceContextLoss(); gl.domElement.remove()
  }
}
export default mount
