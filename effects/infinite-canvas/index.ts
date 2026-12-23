import * as THREE from 'three'
import type { Mount } from '../../src/types'
import { calm, chase, clamp, listener, loop, smooth } from '../../src/kit'
import { pictures, RATIO } from '../../src/media'

const LENS = 900          // camera distance: at z = 0 one unit is one pixel
const COUNT = 4           // cells in the pool, each way, on each of the two layers
const DEPTH = 440         // between the two layers
const NEAR = 260, FAR = 410 // beyond these depths a picture fades
const MIDDLE = -70        // middle of the stretch a layer lives in
const DISSOLVE = 0.9      // seconds
const ground = new THREE.Color('#101318').convertLinearToSRGB()

const vertex = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`
const fragment = `
  uniform sampler2D uMap; uniform vec2 uSize; uniform vec3 uGround; uniform float uLight, uAlpha; varying vec2 vUv;
  void main() {
    vec2 q = abs(vUv - .5) * uSize - uSize * .5 + 10.;
    float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - 10.;
    gl_FragColor = vec4(mix(uGround, texture2D(uMap, vUv).rgb, uLight), (1. - smoothstep(-fwidth(d), 0., d)) * uAlpha);
  }`

/** The same cell always gives the same random numbers. */
const random = (x: number, y: number, z: number, n: number) => {
  const s = Math.sin(x * 12.7 + y * 78.2 + z * 37.7 + n * 9.1) * 43758.5
  return s - Math.floor(s)
}
/** The copy of `home` closest to the camera: this is what makes the world endless. */
const wrap = (home: number, count: number, cam: number) => home + count * Math.round((cam - home) / count)
/** Every other layer sits half a cell off, so it shows through the gaps. */
const shift = (z: number) => (z & 1) * 0.5
/** A card that has passed the viewer slows down, so it can dissolve in its own time. */
const approach = (z: number) => (z < 240 ? z : 240 + 160 * (1 - Math.exp((240 - z) / 160)))

const mount: Mount = el => {
  const gl = new THREE.WebGLRenderer({ antialias: true })
  gl.setPixelRatio(Math.min(devicePixelRatio, 2))
  gl.setClearColor('#101318')
  gl.domElement.style.cssText = 'cursor:grab;touch-action:none'
  el.append(gl.domElement)
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 10, 6000), plane = new THREE.PlaneGeometry()
  camera.position.z = LENS

  const loaded = new Set<THREE.Texture>(), load = new THREE.TextureLoader()
  const maps = pictures(800).map(url => load.load(url, t => loaded.add(t)))
  const cards = Array.from({ length: COUNT * COUNT * 2 }, (_, i) => {
    const material = new THREE.ShaderMaterial({
      vertexShader: vertex, fragmentShader: fragment, transparent: true, depthTest: false,
      uniforms: { uMap: { value: maps[0] }, uSize: { value: new THREE.Vector2() }, uGround: { value: ground }, uLight: { value: 1 }, uAlpha: { value: 0 } },
    })
    const mesh = new THREE.Mesh(plane, material)
    scene.add(mesh)
    return { home: [i % COUNT, Math.floor(i / COUNT) % COUNT, Math.floor(i / COUNT ** 2)], cell: [NaN, 0, 0], seen: 0, mesh, u: material.uniforms }
  })

  let w = 1, h = 1, cellW = 1, cellH = 1, cardW = 1
  const cam = { x: 0, y: 0, z: -110, vx: 0, vy: 0, vz: 0, leanX: 0, leanY: 0 }
  const size = () => {
    const oldW = cellW, oldH = cellH
    w = el.clientWidth || 1; h = el.clientHeight || 1
    cellW = w * 0.48; cellH = h * 0.62; cardW = Math.sqrt(w * h * 0.088 * RATIO)
    // Keep looking at the same place in the world.
    if (oldW > 1) { cam.x *= cellW / oldW; cam.y *= cellH / oldH } else { cam.x = cellW * 0.36; cam.y = cellH * -0.3 }
    gl.setSize(w, h)
    camera.aspect = w / h; camera.fov = 2 * Math.atan(h / 2 / LENS) * 180 / Math.PI; camera.updateProjectionMatrix()
    cards.forEach(c => c.u.uSize.value.set(cardW, cardW / RATIO))
  }
  const ro = new ResizeObserver(size); ro.observe(el); size()

  const { on, off } = listener()
  let down = false, px = 0, py = 0, moved = 0, pointX = 0, pointY = 0, now = 0, wheeled = -1, rest = cam.z, settling = true
  on(el, 'pointerdown', e => {
    down = true; px = e.clientX; py = e.clientY; cam.vx = cam.vy = 0
    el.setPointerCapture(e.pointerId); gl.domElement.style.cursor = 'grabbing'
  })
  on(el, 'pointermove', e => {
    const box = el.getBoundingClientRect()
    pointX = (e.clientX - box.left) / w - 0.5; pointY = (e.clientY - box.top) / h - 0.5
    if (!down) return
    const dx = e.clientX - px, dy = e.clientY - py, dt = Math.max((e.timeStamp - moved) / 1000, 1 / 240)
    px = e.clientX; py = e.clientY; moved = e.timeStamp
    cam.x -= dx; cam.y += dy
    cam.vx += (-dx / dt - cam.vx) * 0.35; cam.vy += (dy / dt - cam.vy) * 0.35
  })
  const up = (e: PointerEvent) => {
    if (!down) return
    down = false; gl.domElement.style.cursor = 'grab'
    if (e.timeStamp - moved > 80 || calm()) cam.vx = cam.vy = 0 // held still before letting go: no throw
  }
  on(el, 'pointerup', up); on(el, 'pointercancel', up)
  on(el, 'wheel', e => {
    e.preventDefault()
    if (e.deltaY) { wheeled = now; settling = false }
    cam.vz = clamp(cam.vz - e.deltaY * 2.6, -1500, 1500)
    cam.vx = clamp(cam.vx + e.deltaX * 4, -2600, 2600)
  }, { passive: false })

  const inView = (x: number, y: number, z: number, scale: number) => {
    const k = LENS / (LENS - z), half = cardW * scale * k / 2
    return Math.abs(x * k) < w / 2 + half && Math.abs(y * k) < h / 2 + half / RATIO
  }

  const stop = loop(el, (dt, t) => {
    now = t
    if (!down) { cam.x += cam.vx * dt; cam.y += cam.vy * dt; cam.vx *= Math.exp(-3.4 * dt); cam.vy *= Math.exp(-3.4 * dt) }
    // Flying stops on a layer, never between two. Even a small notch moves on by one.
    cam.z += cam.vz * dt
    if (t - wheeled < 0.14) cam.vz *= Math.exp(-4 * dt)
    else {
      if (!settling) {
        const gone = (cam.z + cam.vz * 0.12 - rest) / DEPTH
        rest += DEPTH * (cam.vz > 0 ? Math.ceil(gone - 0.08) : Math.floor(gone + 0.08)); settling = true
      }
      cam.vz += ((rest - cam.z) * 14 - cam.vz * 7.5) * dt
    }
    const lean = calm() ? 0 : 36
    cam.leanX = chase(cam.leanX, pointX * lean, 3, dt); cam.leanY = chase(cam.leanY, -pointY * lean, 3, dt)

    for (const c of cards) {
      const place = ([cx, cy, cz]: number[]) => [
        (cx + shift(cz) + (random(cx, cy, cz, 1) - 0.5) * 0.2) * cellW - cam.x - cam.leanX,
        (cy + shift(cz) + (random(cx, cy, cz, 2) - 0.5) * 0.16) * cellH - cam.y - cam.leanY,
        approach(cz * DEPTH + (random(cx, cy, cz, 3) - 0.5) * 100 - cam.z),
        0.85 + random(cx, cy, cz, 4) * 0.25,
      ] as const
      const z = wrap(c.home[2], 2, (cam.z + MIDDLE) / DEPTH)
      const cell = [wrap(c.home[0], COUNT, cam.x / cellW - shift(z)), wrap(c.home[1], COUNT, cam.y / cellH - shift(z)), z]
      let at = place(c.cell)
      // A card moves to the other end of the world only while nobody can see it.
      if (cell.some((v, i) => v !== c.cell[i]) && !(c.u.uAlpha.value > 0.02 && inView(...at))) {
        c.cell = cell; at = place(cell)
        c.seen = inView(...at) ? 0 : 1
        const n = maps.length
        c.u.uMap.value = maps[(((cell[0] + cell[1] * 3 + cell[2] * 6) % n) + n) % n]
      }
      const due = at[2] < NEAR && at[2] > -FAR && loaded.has(c.u.uMap.value) ? 1 : 0
      c.seen = clamp(c.seen + (due ? dt : -dt) / DISSOLVE)
      c.u.uAlpha.value = smooth(0, 1, c.seen)
      c.u.uLight.value = 0.5 + 0.5 * smooth(-460, -60, at[2])
      c.mesh.visible = c.seen > 0
      c.mesh.position.set(at[0], at[1], at[2]); c.mesh.renderOrder = at[2]
      c.mesh.scale.set(cardW * at[3], cardW / RATIO * at[3], 1)
    }
    gl.render(scene, camera)
  })

  return () => {
    stop(); off(); ro.disconnect()
    cards.forEach(c => c.mesh.material.dispose()); maps.forEach(m => m.dispose()); plane.dispose()
    gl.dispose(); gl.forceContextLoss(); gl.domElement.remove()
  }
}
export default mount
