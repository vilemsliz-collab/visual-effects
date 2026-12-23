import * as THREE from 'three'
import type { Mount } from '../../src/types'
import { calm, chase, listener, loop } from '../../src/kit'
import { picture, RATIO } from '../../src/media'

/** All relative to the stage height */
const BAND = 0.18   // how wide the bent border is
const PULL = 0.36   // how far the border is pulled out, as a share of the band
const SPLIT = 0.12  // colour separation, as a share of the band

const vertex = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`
const fragment = `
  uniform sampler2D uScene; uniform vec2 uStage; uniform vec3 uLens; varying vec2 vUv;
  void main() {
    vec2 p = (vUv - .5) * uStage;
    vec2 k = max(abs(p) - (uStage * .5 - uLens.x), 0.);
    float len = length(k), t = min(len / uLens.x, 1.), s = t * t * (3. - 2. * t);
    s *= s;
    vec2 dir = len > 0. ? sign(p) * k / len : vec2(0.);
    vec3 sum = vec3(0.), weight = vec3(0.);
    // Fifteen samples along the pull, from red to blue, give a smooth spectrum.
    for (int i = 0; i < 15; i++) {
      float f = float(i) / 14.;
      vec3 w = vec3(max(0., 1. - 2. * f), 1. - abs(2. * f - 1.), max(0., 2. * f - 1.)) + .06;
      sum += texture2D(uScene, (p - dir * s * (uLens.y + (f - .5) * uLens.z)) / uStage + .5).rgb * w;
      weight += w;
    }
    gl_FragColor = vec4(sum / weight, 1.);
    #include <colorspace_fragment>
  }`

const mount: Mount = el => {
  const gl = new THREE.WebGLRenderer({ antialias: true })
  gl.setPixelRatio(Math.min(devicePixelRatio, 2))
  el.append(gl.domElement)
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(), wall = new THREE.Group()
  scene.background = new THREE.Color('#0b0d11'); scene.add(wall); cam.position.z = 10

  const load = new THREE.TextureLoader(), plane = new THREE.PlaneGeometry(1, 1 / RATIO)
  const cards = Array.from({ length: 20 }, (_, i) => {
    const map = load.load(picture(i, 640)); map.colorSpace = THREE.SRGBColorSpace
    const card = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map }))
    card.position.set((i % 5 - 2) * 1.12 + (Math.floor(i / 5) % 2) * 0.4, (Math.floor(i / 5) - 1.5) * 0.72, 0)
    wall.add(card)
    return card
  })

  const target = new THREE.WebGLRenderTarget(2, 2, { samples: 4, type: THREE.HalfFloatType })
  const uniforms = { uScene: { value: target.texture }, uStage: { value: new THREE.Vector2() }, uLens: { value: new THREE.Vector3() } }
  const lens = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms }))
  const screen = new THREE.Scene(); screen.add(lens)

  const size = () => {
    const w = el.clientWidth, h = el.clientHeight, band = h * BAND
    gl.setSize(w, h); target.setSize(w * gl.getPixelRatio(), h * gl.getPixelRatio())
    cam.left = -w / h; cam.right = w / h; cam.top = 1; cam.bottom = -1; cam.updateProjectionMatrix()
    uniforms.uStage.value.set(w, h); uniforms.uLens.value.set(band, band * PULL, band * SPLIT)
  }
  const ro = new ResizeObserver(size); ro.observe(el)

  let gx = 0, gy = 0
  const { on, off } = listener()
  on(el, 'pointermove', e => {
    const r = el.getBoundingClientRect()
    gx = (0.5 - (e.clientX - r.left) / r.width) * 1.6; gy = ((e.clientY - r.top) / r.height - 0.5) * 1.1
  })
  const drift = calm() ? 0 : 0.06
  const stop = loop(el, (dt, t) => {
    wall.position.x = chase(wall.position.x, gx + Math.sin(t * 0.4) * drift, 4, dt)
    wall.position.y = chase(wall.position.y, gy + Math.cos(t * 0.3) * drift, 4, dt)
    gl.setRenderTarget(target); gl.render(scene, cam)
    gl.setRenderTarget(null); gl.render(screen, cam)
  })

  return () => {
    stop(); off(); ro.disconnect()
    cards.forEach(c => { c.material.map?.dispose(); c.material.dispose() })
    plane.dispose(); lens.geometry.dispose(); lens.material.dispose(); target.dispose()
    gl.dispose(); gl.forceContextLoss(); gl.domElement.remove()
  }
}
export default mount
