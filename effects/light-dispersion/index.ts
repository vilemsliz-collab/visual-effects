import * as THREE from 'three'
import type { Mount } from '../../src/types'
import { calm, chase, listener, loop } from '../../src/kit'

const AMOUNT = 0.16   // how far the colours part at most, as a share of the shorter side
const TAPS = 32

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

const vertex = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`
/** Plain white light: a ring and three beams. Any picture could stand here instead. */
const lightFragment = `
  uniform vec2 uStage; uniform float uTime; varying vec2 vUv;
  float beam(vec2 p, float turn, float at, float w) { float d = p.y * cos(turn) - p.x * sin(turn) - at; return exp(-d * d / (w * w)); }
  void main() {
    vec2 p = (vUv - .5) * uStage;
    float ring = (length(p) - .3) / .012, t = uTime * .2;
    float light = exp(-ring * ring) * 1.2 + beam(p, .5 + sin(t) * .12, .06, .016) + beam(p, -.7 + cos(t * .8) * .1, -.1, .03) * .6 + beam(p, 1.9 + sin(t * .6) * .1, .25, .01);
    gl_FragColor = vec4(vec3(light), 1.);
  }`
const splitFragment = `
  uniform sampler2D uLight; uniform vec2 uStage, uCentre; uniform vec3 uGround; varying vec2 vUv;
  ${spectrum} ${develop}
  void main() {
    // Away from the pointer. Right under it nothing splits.
    vec2 d = vUv - uCentre;
    float len = length(d);
    vec2 way = d / max(len, 1e-5) * smoothstep(0., .35, len) * ${AMOUNT} / uStage;
    vec3 sum = vec3(0.), weight = vec3(0.);
    for (int i = 0; i < ${TAPS}; i++) {
      float t = float(i) / ${TAPS - 1}.;
      vec3 colour = spectrum(t);
      sum += texture2D(uLight, vUv + way * (t - .5)).rgb * colour; weight += colour;
    }
    // Divided by their sum, the colours add up to pure white again: no split, no change.
    gl_FragColor = vec4(develop(sum / weight, uGround, 2.6), 1.);
  }`

const mount: Mount = el => {
  const gl = new THREE.WebGLRenderer()
  gl.setPixelRatio(Math.min(devicePixelRatio, 1.5)); el.append(gl.domElement)
  const target = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false })
  const uStage = { value: new THREE.Vector2() }, uTime = { value: 2 }, uCentre = { value: new THREE.Vector2(0.5, 0.5) }
  const light = new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: lightFragment, uniforms: { uStage, uTime } })
  const split = new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: splitFragment, uniforms: { uStage, uCentre, uLight: { value: target.texture }, uGround: { value: new THREE.Color('#14191b') } } })
  const scene = new THREE.Scene(), camera = new THREE.Camera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), light)
  quad.frustumCulled = false; scene.add(quad)
  const draw = (material: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) => { quad.material = material; gl.setRenderTarget(to); gl.render(scene, camera) }

  const ro = new ResizeObserver(() => {
    const w = el.clientWidth || 1, h = el.clientHeight || 1
    gl.setSize(w, h); target.setSize(w * gl.getPixelRatio(), h * gl.getPixelRatio()); uStage.value.set(w, h).divideScalar(Math.min(w, h))
  })
  ro.observe(el)
  let x = 0.5, y = 0.5
  const { on, off } = listener()
  on(el, 'pointermove', e => { const r = el.getBoundingClientRect(); x = (e.clientX - r.left) / r.width; y = 1 - (e.clientY - r.top) / r.height })

  const still = calm()
  const stop = loop(el, dt => {
    if (!still) uTime.value += dt
    uCentre.value.set(chase(uCentre.value.x, x, 5, dt), chase(uCentre.value.y, y, 5, dt))
    draw(light, target); draw(split, null)
  })
  return () => {
    stop(); off(); ro.disconnect()
    ;[target, light, split, quad.geometry].forEach(d => d.dispose())
    gl.dispose(); gl.forceContextLoss(); gl.domElement.remove()
  }
}
export default mount
