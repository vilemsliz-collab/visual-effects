import * as THREE from 'three'
import type { Mount } from '../../src/types'
import { calm, chase, clamp, listener, loop } from '../../src/kit'

/** Real colours of light, from 645 to 400 nm. Fitted curves of the eye's response give XYZ, then linear RGB. Yellow-green to turquoise is cut out by design. */
const spectrum = `
  float lobe(float x, float mid, float left, float right) { float t = (x - mid) * (x < mid ? left : right); return exp(-.5 * t * t); }
  vec3 spectrum(float t) {
    float u = clamp(t, 0., 1.) * .772, nm = 645. - 245. * (u < .355 ? min(u, .33) : .608 + max(u - .38, 0.));
    float x = .362 * lobe(nm, 442., .0624, .0374) + 1.056 * lobe(nm, 599.8, .0264, .0323) - .065 * lobe(nm, 501.1, .049, .0382);
    float y = .821 * lobe(nm, 568.8, .0213, .0247) + .286 * lobe(nm, 530.9, .0613, .0322);
    float z = 1.217 * lobe(nm, 437., .0845, .0278) + .681 * lobe(nm, 459., .0385, .0725);
    vec3 c = vec3(3.2405 * x - 1.5371 * y - .4985 * z, -.9693 * x + 1.876 * y + .0416 * z, .0556 * x - .204 * y + 1.0572 * z);
    // Outside what a screen can show: towards grey, never cut off. Then equally bright everywhere.
    float grey = max(dot(c, vec3(.2126, .7152, .0722)), 1e-6), low = min(c.r, min(c.g, c.b));
    if (low < 0.) c = mix(vec3(grey), c, grey / (grey - low));
    c /= max(c.r, max(c.g, c.b));
    return mix(c, vec3(1.), .85 * smoothstep(.025, 0., abs(u - .355))); // the cut is hidden in white
  }`
/** Like film: light only fills the headroom above the ground. No light leaves the ground exactly as it is, much light never clips. */
const develop = `
  vec3 develop(vec3 light, vec3 ground, float exposure) {
    vec3 c = 1. - (1. - ground) * exp(-exposure * light);
    c = mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c));
    return c + (fract(sin(dot(gl_FragCoord.xy, vec2(41.3, 289.1))) * 9731.7) - .5) / 255.; // hides banding
  }`

const COUNT = 4
const fragment = `
  uniform vec2 uStage; uniform vec3 uGround; uniform vec4 uPlace[${COUNT}], uLook[${COUNT}]; varying vec2 vUv;
  ${spectrum} ${develop}
  void main() {
    vec3 light = vec3(0.);
    for (int i = 0; i < ${COUNT}; i++) {
      vec4 place = uPlace[i], look = uLook[i];  // x, y, turn, length | width, strength, first colour, share of the spectrum
      vec2 p = (vec2(vUv.x, 1. - vUv.y) - place.xy) * uStage;
      float c = cos(place.z), s = sin(place.z);
      vec2 q = vec2(c * p.x + s * p.y, c * p.y - s * p.x);
      float half_ = place.w * .5, w = place.w * look.x * .5, soft = w * .7;
      // A straight shaft with soft sides ...
      vec2 d = vec2(max(abs(q.x) - half_, 0.), q.y);
      float shaft = exp(-dot(d, d) / (2. * soft * soft));
      // ... mixed with light that fans out from its start.
      vec2 o = q + vec2(half_, 0.);
      float angle = atan(o.y, o.x) / .3, cone = exp(-angle * angle - length(o) / (place.w * .8)) * smoothstep(0., .02, o.x);
      // The colours lie across the beam, as behind a prism.
      vec3 colour = spectrum(look.z + look.w * clamp(q.y / (3.4 * w) + .5, 0., 1.));
      colour = mix(vec3(dot(colour, vec3(.2126, .7152, .0722))), colour, .85);
      light += 1. - exp(-colour * mix(shaft, cone, .64) * look.y * .7);
    }
    gl_FragColor = vec4(develop(light, uGround, 1.8), 1.);
  }`

/** Slow, never repeating wander between -1 and 1 */
const wander = (t: number, seed: number) => (Math.sin(t + seed) + Math.sin(t * 2.13 + seed * 3.7) * 0.5 + Math.sin(t * 4.31 + seed * 7.1) * 0.25) / 1.75

const mount: Mount = el => {
  const gl = new THREE.WebGLRenderer()
  gl.setPixelRatio(Math.min(devicePixelRatio, 1.5)); gl.domElement.style.cssText = 'cursor:grab;touch-action:none'
  el.append(gl.domElement)
  const beam = (x: number, y: number, turn: number, long: number, wide: number, power: number, from: number, share: number) =>
    ({ x, y, turn, goalX: x, goalY: y, goalTurn: turn, long, wide, power, from, share })
  const beams = [
    beam(0.2, 0.3, 0.55, 1.1, 0.28, 1, 0.12, 0.54), beam(0.8, 0.25, 2.5, 1, 0.2, 0.9, 0.3, 0.7),
    beam(0.62, 0.85, -1.9, 0.9, 0.24, 0.7, 0, 0.6), beam(0.3, 0.9, -0.5, 0.8, 0.12, 0.6, 0.4, 0.6),
  ]
  const uniforms = {
    uStage: { value: new THREE.Vector2() }, uGround: { value: new THREE.Color('#14191b') },
    uPlace: { value: beams.map(() => new THREE.Vector4()) }, uLook: { value: beams.map(b => new THREE.Vector4(b.wide, b.power, b.from, b.share)) },
  }
  const scene = new THREE.Scene(), camera = new THREE.Camera()
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms, fragmentShader: fragment, vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }` }))
  quad.frustumCulled = false; scene.add(quad)

  let w = 1, h = 1
  const ro = new ResizeObserver(() => { w = el.clientWidth || 1; h = el.clientHeight || 1; gl.setSize(w, h); uniforms.uStage.value.set(w, h).divideScalar(Math.min(w, h)) })
  ro.observe(el)

  const { on, off } = listener()
  let held: typeof beams[number] | null = null, x = 0, y = 0
  const near = (e: MouseEvent) => {
    const r = el.getBoundingClientRect(); x = (e.clientX - r.left) / w; y = (e.clientY - r.top) / h
    const far = (b: typeof beams[number]) => Math.hypot((b.goalX - x) * w, (b.goalY - y) * h)
    return beams.reduce((a, b) => (far(b) < far(a) ? b : a))
  }
  on(el, 'pointerdown', e => { held = near(e); el.setPointerCapture(e.pointerId); gl.domElement.style.cursor = 'grabbing' })
  on(el, 'pointermove', e => { const oldX = x, oldY = y; near(e); if (held) { held.goalX = clamp(held.goalX + x - oldX, -0.1, 1.1); held.goalY = clamp(held.goalY + y - oldY, -0.1, 1.1) } })
  const drop = () => { held = null; gl.domElement.style.cursor = 'grab' }
  on(el, 'pointerup', drop); on(el, 'pointercancel', drop)
  on(el, 'wheel', e => { e.preventDefault(); (held ?? near(e)).goalTurn += e.deltaY * 0.002 }, { passive: false })

  const motion = calm() ? 0 : 1
  const stop = loop(el, (dt, t) => {
    beams.forEach((b, i) => {
      b.x = chase(b.x, b.goalX, 14, dt); b.y = chase(b.y, b.goalY, 14, dt); b.turn = chase(b.turn, b.goalTurn, 10, dt)
      // Light travels along its own axis and sways a little, like sun through dust.
      const along = wander(t * 0.45, i * 9) * 0.06 * motion, turn = b.turn + wander(t * 0.3, i * 9 + 4) * 0.04 * motion
      uniforms.uPlace.value[i].set(b.x + Math.cos(b.turn) * along, b.y + Math.sin(b.turn) * along, turn, b.long)
      uniforms.uLook.value[i].y = b.power * (1 + wander(t * 1.3, i * 9 + 2) * 0.1 * motion)
    })
    gl.render(scene, camera)
  })
  return () => {
    stop(); off(); ro.disconnect(); quad.geometry.dispose(); quad.material.dispose()
    gl.dispose(); gl.forceContextLoss(); gl.domElement.remove()
  }
}
export default mount
