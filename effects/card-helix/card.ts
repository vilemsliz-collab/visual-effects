import * as THREE from 'three'
import type { Pose } from './helix'

const vertex = `
  uniform vec2 uCard; uniform float uBend;
  varying vec2 vUv; varying float vTurn;
  void main() {
    vUv = uv;
    vec3 p = vec3(position.xy * uCard, 0.);
    // Rolled round an upright cylinder: the width along the surface stays what it was.
    float b = max(uBend, 1e-3), a = p.x * b, r = 1. / b;
    p.x = sin(a) * r; p.z = (cos(a) - 1.) * r;
    vec4 v = modelViewMatrix * vec4(p, 1.);
    vTurn = abs(normalize(normalMatrix * vec3(sin(a), 0., cos(a))).z);
    gl_Position = projectionMatrix * v;
  }`
const fragment = `
  uniform sampler2D uMap; uniform float uShow, uFar, uNight; uniform vec2 uCard;
  varying vec2 vUv; varying float vTurn;
  void main() {
    vec2 uv = gl_FrontFacing ? vUv : vec2(1. - vUv.x, vUv.y);
    vec3 c = texture2D(uMap, uv).rgb * mix(.8, 1., vTurn);
    // A hairline keeps white pictures readable on white paper.
    vec2 e = min(vUv, 1. - vUv) * uCard, w = fwidth(e);
    float line = 1. - min(smoothstep(0., w.x * 1.6, e.x), smoothstep(0., w.y * 1.6, e.y));
    c = mix(c, vec3(mix(.72, .2, uNight)), line * .7);
    c = mix(c, vec3(1. - uNight), uFar);
    gl_FragColor = vec4(c, uShow);
    #include <colorspace_fragment>
  }`

const plane = new THREE.PlaneGeometry(1, 1, 24, 1)
const local = new THREE.Ray(), inverse = new THREE.Matrix4()

/** One picture. Every card has the same area, whatever its ratio. */
export class Card {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  size = new THREE.Vector2(1, 1)
  private u
  constructor(public area = 4.3) {
    this.u = {
      uMap: { value: null as THREE.Texture | null }, uCard: { value: this.size }, uBend: { value: 0 },
      uShow: { value: 0 }, uFar: { value: 0 }, uNight: { value: 0 },
    }
    this.mesh = new THREE.Mesh(plane, new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms: this.u, side: THREE.DoubleSide, transparent: true }))
    this.mesh.visible = false
    this.mesh.frustumCulled = false
  }
  picture(map: THREE.Texture, ratio: number) {
    this.u.uMap.value = map
    this.size.set(Math.sqrt(this.area * ratio), Math.sqrt(this.area / ratio))
  }
  place(p: Pose, show: number, night = 0, haze = 0.09) {
    const m = this.mesh
    m.visible = show > 0.004 && !!this.u.uMap.value
    m.position.set(p[0], p[1], p[2]); m.rotation.set(p[3], p[4], p[5], 'YXZ'); m.scale.setScalar(p[6])
    this.u.uBend.value = p[7]; this.u.uShow.value = show; this.u.uNight.value = night
    // What is further away is a little lighter, like in haze.
    this.u.uFar.value = Math.min(0.34, Math.max(0, -p[2] * haze))
  }
  /** Distance along the ray to this card, or Infinity. The mesh is bent on the graphics card, so it is tested flat. */
  hit(ray: THREE.Ray) {
    this.mesh.updateWorldMatrix(true, false)
    const r = local.copy(ray).applyMatrix4(inverse.copy(this.mesh.matrixWorld).invert()), k = -r.origin.z / r.direction.z
    const x = r.origin.x + r.direction.x * k, y = r.origin.y + r.direction.y * k
    return k > 0 && Math.abs(x) < this.size.x / 2 && Math.abs(y) < this.size.y / 2 ? k * this.mesh.scale.x : Infinity
  }
  dispose() { this.u.uMap.value?.dispose(); this.mesh.material.dispose() }
}

/** Decoded off the main thread, so a picture arriving never stops the motion. */
export async function loadPicture(url: string, signal?: AbortSignal) {
  const blob = await fetch(url, { signal }).then(r => { if (!r.ok) throw new Error(`picture ${r.status}`); return r.blob() })
  const bitmap = await createImageBitmap(blob, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
  const t = new THREE.Texture(bitmap)
  t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true
  return { map: t, ratio: bitmap.width / bitmap.height }
}
