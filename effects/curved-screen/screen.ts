import * as THREE from 'three'

/**
 * A wall of flat pictures that can be bent around the viewer. Everything is
 * measured in CSS pixels from the middle of the stage, y up. `curve` is
 * 1 / radius: 0 is a flat wall where a picture is pixel-exact.
 */
const vertex = `
  uniform vec4 uBox; uniform vec3 uView; uniform float uCurve; varying vec2 vUv; varying float vTurn;
  void main() {
    vec2 p = uBox.xy + position.xy * uBox.zw;
    float a = p.x * uCurve, z = 0.;
    if (abs(uCurve) > 1e-7) { p.x = sin(a) / uCurve; z = (1. - cos(a)) / uCurve; }
    vUv = uv; vTurn = a;
    float w = max(1. - z / uView.z, .05);
    gl_Position = vec4(p * 2. / uView.xy, 0., w);
  }`
const fragment = `
  uniform sampler2D uMap; uniform vec4 uBox, uHit; uniform float uRound, uAlpha, uShade; varying vec2 vUv; varying float vTurn;
  void main() {
    vec2 size = uBox.zw, uv = vUv;
    // One ripple. uHit: place (xy, 0..1), age in seconds, strength. Lengths are shares of the picture's diagonal.
    float light = 0.;
    if (uHit.w > 0.) {
      vec2 d = (vUv - uHit.xy) * size / length(size);
      float r = length(d), x = (r - uHit.z * .85) / .07;
      float wave = exp(-x * x) * cos(x * 2.4) * uHit.w * exp(-uHit.z * 2.6);
      vec2 dir = r > 1e-4 ? d / r : vec2(0.);
      uv -= dir * wave * .028 * length(size) / size;
      light = wave * dot(dir, vec2(-.5, .86)) * .16;
    }
    vec2 q = abs(vUv - .5) * size - size * .5 + uRound;
    float edge = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - uRound;
    float a = uAlpha * clamp(.5 - edge / max(fwidth(edge), 1e-4), 0., 1.);
    vec3 c = texture2D(uMap, clamp(uv, 0., 1.)).rgb + light;
    c *= 1. - uShade * (1. - cos(vTurn));
    gl_FragColor = vec4(c * a, a);
  }`

export interface Place { x: number; y: number; w: number; h: number }

const plane = () => new THREE.PlaneGeometry(1, 1, 40, 1)
const loader = new THREE.TextureLoader()

export class Screen {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  readonly u = {
    uMap: { value: null as THREE.Texture | null }, uBox: { value: new THREE.Vector4() }, uHit: { value: new THREE.Vector4() },
    uCurve: { value: 0 }, uRound: { value: 8 }, uAlpha: { value: 0 }, uShade: { value: 0.5 }, uView: { value: new THREE.Vector3(1, 1, 1) },
  }
  ready = false
  constructor(url: string) {
    this.mesh = new THREE.Mesh(plane(), new THREE.ShaderMaterial({
      vertexShader: vertex, fragmentShader: fragment, uniforms: this.u,
      transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false,
    }))
    this.mesh.frustumCulled = false
    this.u.uMap.value = loader.load(url, () => { this.ready = true })
    this.u.uMap.value.anisotropy = 4
  }
  place(p: Place, curve: number, view: THREE.Vector3) {
    this.u.uBox.value.set(p.x, p.y, p.w, p.h); this.u.uCurve.value = curve; this.u.uView.value.copy(view)
    this.mesh.visible = Math.abs(p.x * curve) < 1.45
  }
  dispose() { this.u.uMap.value?.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose() }
}

/** Where a point of the stage lands on the flat wall: the inverse of the vertex shader, for clicks. */
export const unbend = (x: number, y: number, curve: number, eye: number) => {
  if (curve < 1e-7) return { x, y }
  // x = sin(a) R / w, w = 1 - (1 - cos a) R / eye. A few Newton-free steps are enough for a gentle curve.
  let a = x * curve, w = 1
  for (let i = 0; i < 8; i++) { w = 1 - (1 - Math.cos(a)) / curve / eye; a = Math.asin(Math.max(-1, Math.min(1, x * w * curve))) }
  return { x: a / curve, y: y * w }
}

/** Renderer, scene and size for a stage of screens */
export function wall(el: HTMLElement) {
  const gl = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  gl.outputColorSpace = THREE.LinearSRGBColorSpace // colours pass through untouched
  gl.setPixelRatio(Math.min(devicePixelRatio, 2))
  el.append(gl.domElement)
  const scene = new THREE.Scene(), cam = new THREE.Camera(), view = new THREE.Vector3(1, 1, 1)
  const size = () => { gl.setSize(el.clientWidth, el.clientHeight); view.set(el.clientWidth, el.clientHeight, el.clientWidth * 1.15) }
  const ro = new ResizeObserver(size); ro.observe(el); size()
  return {
    gl, scene, view,
    draw: () => gl.render(scene, cam),
    stop: () => { ro.disconnect(); gl.dispose(); gl.forceContextLoss(); gl.domElement.remove() },
  }
}
