import * as THREE from 'three'
import type { Mount } from '../../src/types'
import { calm, clamp, listener, loop, smooth, style } from '../../src/kit'
import { pictures, RATIO } from '../../src/media'

const LENS = 900, COUNT = 32, TAU = Math.PI * 2, GOLDEN = Math.PI * (3 - Math.sqrt(5))
const { sin, cos, min, exp, floor, sqrt } = Math

/** Seat of card i of n at time t on a stage w × h: x, y, z, turn x, turn y, turn z, scale, opacity. `c` is the card width. */
type Formation = (i: number, n: number, t: number, w: number, h: number, c: number) => number[]

/** Pure functions of time. That is what makes it possible to change one's mind half-way. */
const FORMATIONS: Record<string, Formation> = {
  /** A tilted wheel, turning */
  ring(i, n, t, w, h) {
    const a = i / n * TAU + t * 1.5, r = min(w, h * 1.3) * 0.44, tilt = 0.42, roll = -0.16
    const x = sin(a) * r, d = cos(a) * r, y = -d * sin(tilt)
    return [x * cos(roll) - y * sin(roll), x * sin(roll) + y * cos(roll), d * cos(tilt) - 220, tilt * cos(a), a, roll, 0.5, 1]
  },
  /** A rising spiral */
  helix(i, n, t, w, h) {
    const u = i / (n - 1), a = u * TAU * 2.4 + t * 1.8, r = min(w, h) * 0.34
    return [sin(a) * r, (0.5 - u) * h * 1.05, cos(a) * r - 260, 0, a, 0.1, 0.46, 1]
  },
  /** A hand of cards that opens, with a ripple running through it */
  fan(i, n, t, _w, h) {
    const u = i / (n - 1), open = smooth(0.25, 1, t), a = (u - 0.5) * (0.08 + open * 1.22)
    const lift = exp(-((u - (t - 0.9) * 1.1) ** 2) / 0.006) * 46 * open, r = h * 0.82 + lift
    return [sin(a) * r, cos(a) * r - h * 0.7, i * 1.5 + lift - 160, 0, 0, -a, 0.82, 1]
  },
  /** A leaning wall whose columns slide against each other */
  wall(i, n, t, _w, _h, c) {
    const cols = Math.round(sqrt(n * 1.1)), rows = Math.ceil(n / cols), col = i % cols, gapY = c * 0.42, span = rows * gapY
    const slide = (floor(i / cols) + 0.5) * gapY + t * c * 0.3 * (col % 2 ? 1 : -1)
    const y = ((slide % span) + span) % span - span / 2, x = (col - (cols - 1) / 2) * c * 0.63, roll = 0.3, lean = -0.62
    const up = x * sin(roll) + y * cos(roll)
    // Columns wrap round, so cards fade at both ends.
    return [x * cos(roll) - y * sin(roll), up * cos(lean), up * sin(lean) - 260, lean, 0, roll, 0.6, smooth(0, 0.14, 0.5 - Math.abs(y / span))]
  },
  /** A sphere that bursts open */
  burst(i, n, t, w, h) {
    const y = 1 - 2 * (i + 0.5) / n, a = i * GOLDEN + t * 1.1, x = cos(a) * sqrt(1 - y * y), z = sin(a) * sqrt(1 - y * y)
    const r = min(w, h) * (0.16 + 0.5 * smooth(0.45, 1.5, t))
    return [x * r * 1.2, y * r, z * r - 200, y * -0.35, x * 0.5, 0, 0.44, 1]
  },
  /** A flight through a tube: rings of eight, each turned a little further */
  tunnel(i, n, t, w, h) {
    const ring = floor(i / 8), a = (i % 8) / 8 * TAU + ring * 0.2 + t * 0.45, d = (ring / Math.ceil(n / 8) + t * 0.3) % 1, r = min(w, h) * 0.52
    return [cos(a) * r * 1.2, sin(a) * r, -1900 + d * 2300, sin(a) * 0.9, -cos(a) * 0.9, 0, 0.92, smooth(0, 0.2, d) * (1 - smooth(0.86, 1, d))]
  },
}

const vertex = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`
const fragment = `
  uniform sampler2D uMap; uniform float uAlpha, uLight; varying vec2 vUv;
  const vec2 size = vec2(${RATIO}, 1.);
  void main() {
    vec2 q = abs(vUv - .5) * size - size * .5 + .045;
    float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .045;
    // Seen from behind, a card still reads the right way round.
    vec2 uv = gl_FrontFacing ? vUv : vec2(1. - vUv.x, vUv.y);
    gl_FragColor = vec4(texture2D(uMap, uv).rgb * uLight, (1. - smoothstep(-fwidth(d), 0., d)) * uAlpha);
  }`

const mount: Mount = el => {
  const unstyle = style(el, `& canvas { cursor: pointer; } & p { position: absolute; left: 24px; bottom: 20px; color: #8a919c; pointer-events: none; }`)
  const gl = new THREE.WebGLRenderer({ antialias: true }), label = document.createElement('p')
  gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.setClearColor('#101318')
  el.append(gl.domElement, label)
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 10, 6000), plane = new THREE.PlaneGeometry()
  camera.position.z = LENS
  const loaded = new Set<THREE.Texture>(), maps = pictures(640).map(url => new THREE.TextureLoader().load(url, t => loaded.add(t)))

  let w = el.clientWidth || 1, h = el.clientHeight || 1, cardW = 1
  const names = Object.keys(FORMATIONS)
  let current = 0, start = 0, clock = 0
  const aim = (i: number, t: number) => FORMATIONS[names[current]](i, COUNT, t - start, w, h, cardW)

  const cards = Array.from({ length: COUNT }, (_, i) => {
    const uniforms = { uMap: { value: maps[i % maps.length] }, uAlpha: { value: 0 }, uLight: { value: 1 } }
    const mesh = new THREE.Mesh(plane, new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms, transparent: true, side: THREE.DoubleSide, depthTest: false }))
    mesh.rotation.order = 'YXZ'; scene.add(mesh)
    // `gap` is how far the card is from its (moving) seat. A spring pulls it to zero. They start deep in the dark.
    return { mesh, now: [] as number[], speed: Array(8).fill(0), gap: [0, 0, -900, 0, 0, 0, 0, -1.2], pull: Array(8).fill(0), rate: 3.4 + Math.random() * 2.2 }
  })

  /** New seats, no jump: the difference in place AND speed goes into the gap. */
  const next = () => {
    current = (current + 1) % names.length; start = clock; label.textContent = names[current]
    cards.forEach((c, i) => {
      if (!c.now.length) return
      const a = aim(i, clock), b = aim(i, clock + 1 / 120)
      for (let d = 0; d < 8; d++) {
        const gap = c.now[d] - a[d]
        c.gap[d] = d > 2 && d < 6 ? Math.atan2(sin(gap), cos(gap)) : gap // turn the short way
        c.pull[d] = c.speed[d] - (b[d] - a[d]) * 120
      }
      c.rate = 5.2 + Math.random() * 3.2
    })
  }
  label.textContent = names[0]

  const size = () => {
    w = el.clientWidth || 1; h = el.clientHeight || 1; cardW = sqrt(w * h * 0.088 * RATIO)
    gl.setSize(w, h); camera.aspect = w / h; camera.fov = 2 * Math.atan(h / 2 / LENS) * 180 / Math.PI; camera.updateProjectionMatrix()
  }
  const ro = new ResizeObserver(size); ro.observe(el); size()
  const { on, off } = listener()
  on(el, 'click', next)

  const pace = calm() ? 0.15 : 1
  const stop = loop(el, dt => {
    if (dt <= 0) return
    clock += dt * pace
    cards.forEach((c, i) => {
      const seat = aim(i, clock), e = exp(-c.rate * dt)
      let jumped = false
      for (let d = 0; d < 8; d++) {
        const k = (c.pull[d] + c.rate * c.gap[d]) * dt
        c.gap[d] = (c.gap[d] + k) * e; c.pull[d] = (c.pull[d] - c.rate * k) * e
        const value = seat[d] + c.gap[d], step = value - (c.now[d] ?? value)
        if (d < 3 && Math.abs(step) > 400) jumped = true
        c.speed[d] = step / dt; c.now[d] = value
      }
      if (jumped) c.speed.fill(0) // it wrapped round (wall, tunnel): that is no real speed
      const [x, y, z, rx, ry, rz, s, f] = c.now, u = c.mesh.material.uniforms, fade = clamp(f)
      c.mesh.position.set(x, y, z); c.mesh.rotation.set(rx, ry, rz); c.mesh.scale.set(cardW * s, cardW / RATIO * s, 1)
      c.mesh.renderOrder = z
      u.uAlpha.value = loaded.has(u.uMap.value) ? smooth(0, 0.7, fade) : 0
      u.uLight.value = smooth(0.1, 1, fade) * (0.5 + 0.5 * smooth(-700, -60, z))
    })
    gl.render(scene, camera)
  })

  return () => {
    stop(); off(); ro.disconnect(); unstyle()
    cards.forEach(c => c.mesh.material.dispose()); maps.forEach(m => m.dispose()); plane.dispose()
    gl.dispose(); gl.forceContextLoss(); gl.domElement.remove(); label.remove()
  }
}
export default mount
