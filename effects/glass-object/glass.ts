import * as THREE from 'three'
import { DISSOLVE } from '../pixel-dissolve/dissolve'

/** The block: half height and radius, in units of the room */
export const BLOCK = { half: 3.0, radius: 1.75 }

/**
 * A three-sided prism, cut flat at both ends and twisted by a third of a turn, so each side runs
 * into the place of the next one. All edges are slightly rounded: they catch the light.
 */
export function twistedPrism({ half, radius } = BLOCK, turns = 1 / 6, along = 260, around = 180) {
  const pos: number[] = [], normal: number[] = [], index: number[] = []
  const flat = 16, soft = 34 // higher is sharper: the ends, the three long edges
  const point = (u: number, v: number, out: THREE.Vector3) => {
    const f = (v - 0.5) * Math.PI, s = Math.sin(f), c = Math.max(0, Math.cos(f))
    const y = Math.sign(s) * Math.abs(s) ** (2 / flat), t = u * Math.PI * 2
    let sum = 0
    for (let i = 0; i < 3; i++) sum += Math.max(0, Math.cos(t - (i * Math.PI * 2) / 3)) ** soft
    const r = 0.62 * radius * sum ** (-1 / soft) * c ** (2 / flat), a = t + y * turns * Math.PI
    return out.set(Math.cos(a) * r, y * half, Math.sin(a) * r)
  }
  const p = new THREE.Vector3(), q = new THREE.Vector3(), w = new THREE.Vector3(), e = 1e-4
  for (let j = 0; j <= along; j++) for (let i = 0; i <= around; i++) {
    const u = i / around, v = 0.004 + (j / along) * 0.992
    point(u, v, p); point(u + e, v, q); point(u - e, v, w); q.sub(w)
    const t = new THREE.Vector3(); point(u, v + e, w); point(u, v - e, t); w.sub(t)
    w.cross(q).normalize()
    pos.push(p.x, p.y, p.z); normal.push(w.x, w.y, w.z)
    if (i < around && j < along) { const a = j * (around + 1) + i, b = a + around + 1; index.push(a, b, a + 1, b, b + 1, a + 1) }
  }
  // Close the two ends
  for (const j of [0, along]) {
    const c = pos.length / 3, y = pos[j * (around + 1) * 3 + 1]
    pos.push(0, y, 0); normal.push(0, Math.sign(y), 0)
    for (let i = 0; i < around; i++) { const a = j * (around + 1) + i; if (j) index.push(a, c, a + 1); else index.push(a, a + 1, c) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  g.setIndex(index)
  return g
}

const vertex = `
  varying vec3 vP, vN;
  void main() { vec4 p = modelViewMatrix * vec4(position, 1.); vP = p.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * p; }`

/** The far side: where light leaves the glass, and which way that surface looks */
const backFragment = `
  varying vec3 vP, vN;
  void main() { gl_FragColor = vec4(normalize(vN), vP.z); }`

const fragment = `
  uniform sampler2D uBehind, uBack;
  uniform vec2 uSize;      // drawing buffer of the current target
  uniform float uNight;    // 0 white room, 1 black room
  uniform float uShow;     // plain fade, for reduced motion
  uniform float uWall;     // view-space depth of what lies behind
  uniform vec3 uIor;       // red, blue, bounce light
  uniform mat4 projectionMatrix;
  varying vec3 vP, vN;
  ${DISSOLVE}
  vec2 onScreen(vec3 p) { vec4 c = projectionMatrix * vec4(p, 1.); return c.xy / c.w * .5 + .5; }

  // The studio around the glass: a bright room with dark flags, so clear glass gets an outline. Inverted at night.
  float studio(vec3 d) {
    float flag = smoothstep(.34, .5, abs(d.x)) * smoothstep(.98, .8, abs(d.x)) * smoothstep(.9, .3, abs(d.y));
    float top = smoothstep(.55, .75, d.y) * smoothstep(.99, .9, d.y);
    float day = 1. - .55 * flag - .3 * top, night = 1.15 * flag * smoothstep(-.7, .5, d.y) + .5 * top;
    return mix(day, night, uNight);
  }

  void main() {
    vec2 b = block(gl_FragCoord.xy);
    if (b.x < 0.) discard;
    vec2 here = gl_FragCoord.xy / uSize;
    vec3 V = normalize(vP), N = normalize(vN);
    if (dot(N, V) > 0.) N = -N;

    // One look at the far side is shared by all colours; each colour then bends on its own.
    vec3 mid = refract(V, N, 1. / mix(uIor.x, uIor.y, .5));
    float thick = clamp((texture2D(uBack, here).a - vP.z) / min(mid.z, -.2), 0., 3.4);
    vec4 far = texture2D(uBack, onScreen(vP + mid * thick));
    vec3 M = dot(far.xyz, far.xyz) > .1 ? normalize(far.xyz) : -N;
    if (dot(M, mid) < 0.) M = -M;

    vec3 sum = vec3(0.), weight = vec3(0.);
    float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5;
    for (int i = 0; i < 16; i++) {
      float f = clamp((float(i) + .5 + jitter * .7) / 16., 0., 1.), ior = mix(uIor.x, uIor.y, f);
      vec3 w = max(vec3(1. - 2. * f, 1. - abs(2. * f - 1.), 2. * f - 1.), 0.) + .02;
      vec3 T = refract(V, N, 1. / ior), O = refract(T, -M, ior);
      float lost = 0.;
      if (dot(O, O) < .01) { O = reflect(T, -M); lost = 1.; }
      vec3 E = vP + T * thick;
      vec2 uv = onScreen(E + O * ((uWall - E.z) / min(O.z, -.12)));
      uv = 1. - abs(1. - mod(uv, 2.)); // what is off the screen is mirrored in
      vec3 c = texture2D(uBehind, uv).rgb;
      float side = max(lost, smoothstep(.5, .15, -O.z));
      c = mix(c, vec3(studio(O)), side * mix(.14, .8, uNight));
      sum += c * w; weight += w;
    }
    vec3 col = sum / weight;

    float facing = clamp(-dot(N, V), 0., 1.), fresnel = .04 + .96 * pow(1. - facing, 5.);
    vec3 R = reflect(V, N);
    col = mix(col, vec3(studio(R)), fresnel * .9);
    // The rim holds the shape on paper white, and glows in the dark.
    float rim = pow(1. - facing, 2.6);
    col = mix(col * (1. - .62 * rim), col + .35 * rim, uNight);
    // A small hard light, the one thing that is brighter than the paper
    float glint = pow(max(dot(R, normalize(vec3(-.45, .7, .55))), 0.), 260.) + .5 * pow(max(dot(R, normalize(vec3(.8, -.2, .5))), 0.), 420.);
    col += glint;

    if (b.x < 1.) {
      // A block on its way out: one flat colour from behind, tinted by its place in the spectrum.
      vec2 centre = (floor(gl_FragCoord.xy / uCell) + .5) * uCell / uSize;
      // The front itself is a spectrum: red leads, violet follows.
      float f = clamp(b.x + (b.y - .5) * .5, 0., 1.);
      vec3 hue = clamp(abs(mod(f * 4.8 + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.);
      vec3 flat_ = mix(texture2D(uBehind, centre).rgb, hue, .85 * step(.3, b.y));
      col = mix(flat_, col, step(.7, b.x));
    }
    if (uShow < 1.) col = mix(texture2D(uBehind, here).rgb, col, uShow);
    gl_FragColor = vec4(col, 1.);
    #include <colorspace_fragment>
  }`

/** Needs a picture of everything behind it. Call `far()` before drawing the scene that holds `mesh`. */
export class Glass {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  uniforms = {
    uBehind: { value: null as THREE.Texture | null }, uBack: { value: null as THREE.Texture | null },
    uSize: { value: new THREE.Vector2(1, 1) }, uNight: { value: 0 }, uShow: { value: 1 }, uWall: { value: -20 }, uIor: { value: new THREE.Vector3(1.13, 1.235, 0) },
    uGone: { value: 0 }, uCell: { value: 16 }, uSpan: { value: new THREE.Vector2() },
  }
  private back: THREE.ShaderMaterial
  target = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType })
  private only = new THREE.Scene()
  private clear = new THREE.Color()
  private corner = new THREE.Vector3()

  constructor(geometry: THREE.BufferGeometry = twistedPrism()) {
    this.back = new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: backFragment, side: THREE.BackSide })
    this.mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms: this.uniforms }))
    this.uniforms.uBack.value = this.target.texture
  }

  setSize(w: number, h: number) { this.uniforms.uSize.value.set(w, h); this.target.setSize(w, h) }

  /** Draws the far side, and measures the object on screen for the dissolve. */
  far(gl: THREE.WebGLRenderer, cam: THREE.Camera) {
    const { mesh } = this, home = mesh.parent, front = mesh.material
    mesh.updateWorldMatrix(true, false)
    const r = BLOCK.half * mesh.scale.y, h = this.uniforms.uSize.value.y
    const edge = (s: number) => (this.corner.setFromMatrixPosition(mesh.matrixWorld).setY(this.corner.y + r * s).project(cam).y * 0.5 + 0.5) * h
    this.uniforms.uSpan.value.set(edge(-1), edge(1))
    gl.getClearColor(this.clear)
    const alpha = gl.getClearAlpha(), was = gl.getRenderTarget()
    this.only.matrixWorldAutoUpdate = false
    mesh.material = this.back
    this.only.children[0] = mesh // borrowed for one draw: its parent stays the same
    gl.setRenderTarget(this.target); gl.setClearColor(0, 0); gl.clear(); gl.render(this.only, cam)
    this.only.children.length = 0
    mesh.material = front; mesh.parent = home
    gl.setRenderTarget(was); gl.setClearColor(this.clear, alpha)
  }

  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.back.dispose(); this.target.dispose() }
}
