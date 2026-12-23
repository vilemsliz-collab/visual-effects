import type { Mount } from '../../src/types'
import { calm, clamp, listener, loop, style } from '../../src/kit'

const ORBS = 4, PARTS = 16            // each orb is one core and fifteen smaller particles
const UNITS = 800                     // the shorter side of the stage, in the units of the physics
const PACE = 0.7
const INNER = [72, 64, 58, 52, 48, 42, 38], RING = [44, 40, 38, 36, 34, 32, 30, 28]

const shader = /* wgsl */ `
struct Data { size: vec2f, dpr: f32, pad: f32, box: array<vec4f, ${ORBS}> }
@group(0) @binding(0) var<uniform> u: Data;
@group(0) @binding(1) var<storage, read> parts: array<vec4f>;
const light = vec3f(.482, .486, .506);  // thin edges
const deep = vec3f(.122, .129, .157);   // dense middles

fn random(p: vec2f) -> f32 { return fract(sin(dot(p, vec2f(41.3, 289.1))) * 9731.7); }
fn noise(p: vec2f) -> f32 {
  let i = floor(p); let f = fract(p); let w = f * f * (3. - 2. * f);
  return mix(mix(random(i), random(i + vec2f(1., 0.)), w.x), mix(random(i + vec2f(0., 1.)), random(i + vec2f(1., 1.)), w.x), w.y) - .5;
}
/** One particle: full in the middle, nothing beyond two radii */
fn blob(d: vec2f, r: f32) -> f32 { let t = max(0., 1. - dot(d, d) / (r * r * 4.)); return t * t * t; }

@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32(i & 1u) * 4. - 1., f32(i >> 1u) * 4. - 1., 0., 1.);
}
@fragment fn fs(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let p = at.xy / u.dpr;
  // Bend the place we look at, not the orbs: outlines ripple instead of staying round.
  let q = p + vec2f(noise(p * .011), noise(p * .011 + vec2f(31.7, 12.4))) * 18.;
  var ink = vec3f(1.); var total = 0.; var most = 0.; var field = 0.;
  for (var k = 0u; k < ${ORBS}u; k++) {
    let b = u.box[k];
    if (q.x < b.x || q.x > b.z || q.y < b.y || q.y > b.w) { continue; }
    var f = 0.;
    for (var i = k * ${PARTS}u; i < (k + 1u) * ${PARTS}u; i++) {
      let c = parts[i];
      f += blob(q - c.xy, c.z);
      // A mirror image behind the nearest walls. Field and mirror meet the wall squarely, so an orb spreads along it like a drop on glass.
      f += 2. * blob(q - vec2f(select(2. * u.size.x - c.x, -c.x, c.x < u.size.x * .5), c.y), c.z);
      f += 2. * blob(q - vec2f(c.x, select(2. * u.size.y - c.y, -c.y, c.y < u.size.y * .5)), c.z);
    }
    // Grain is counted from the orb, so it travels with it.
    f *= 1. + (random(floor((p - b.xy) * 2.)) - .5) * .08;
    let dense = smoothstep(.85, 3.5, f);
    let cover = smoothstep(.45, .85, f) * (.38 + .32 * dense);
    ink *= mix(vec3f(1.), mix(light, deep, dense), cover);   // like layers of ink on paper
    total += cover; most = max(most, cover); field += f;
  }
  total = min(total, 1.);
  let grey = dot(ink, vec3f(.333));
  ink = clamp(mix(vec3f(grey), ink, 1.6), vec3f(0.), vec3f(1.));
  let cover = clamp(total - max(total - most, 0.) * .2, 0., 1.);   // a little see-through where orbs cross
  let wall = min(min(p.x, u.size.x - p.x), min(p.y, u.size.y - p.y)); let short = min(u.size.x, u.size.y);
  ink = mix(ink, deep, max(smoothstep(1.2, 4., field), .5 - .5 * smoothstep(0., .16 * short, wall)) * .45);
  // A soft lip where an orb touches the wall
  ink = mix(ink, mix(light, deep, .3), (1. - smoothstep(0., .055 * short, wall)) * smoothstep(.1, .55, cover) * .9);
  return vec4f(mix(vec3f(1.), ink, cover), 1.);
}`

interface Part { x: number; y: number; vx: number; vy: number; r: number; pull: number; leash: number; stretch: number; drag: number }

const mount: Mount = el => {
  const unstyle = style(el, `& { background: #fff; touch-action: none; } & canvas { display: block; width: 100%; height: 100%; } & p { position: absolute; inset: 0; display: grid; place-items: center; padding: 24px; text-align: center; color: #1f2128; }`)
  const canvas = document.createElement('canvas'); el.append(canvas)
  const { on, off } = listener()
  let gone = false, device: GPUDevice | undefined, stop = () => {}, ro: ResizeObserver | undefined
  const refuse = () => {
    if (gone) return
    stop(); canvas.remove()
    el.append(Object.assign(document.createElement('p'), { textContent: 'This effect needs WebGPU. Open it in a current Chrome, Edge or Safari.' }))
  }

  const start = async () => {
    const adapter = await navigator.gpu?.requestAdapter()
    const context = adapter && canvas.getContext('webgpu')
    if (!adapter || !context) return refuse()
    const gpu = await adapter.requestDevice()
    if (gone) return gpu.destroy()
    device = gpu
    void gpu.lost.then(refuse)

    const format = navigator.gpu.getPreferredCanvasFormat(), module = gpu.createShaderModule({ code: shader })
    const pipeline = gpu.createRenderPipeline({ layout: 'auto', vertex: { module }, fragment: { module, targets: [{ format }] } })
    const data = new Float32Array(4 + ORBS * 4), dots = new Float32Array(ORBS * PARTS * 4)
    const uniform = gpu.createBuffer({ size: data.byteLength, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
    const storage = gpu.createBuffer({ size: dots.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST })
    const group = gpu.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: uniform } }, { binding: 1, resource: { buffer: storage } }] })
    context.configure({ device: gpu, format, alphaMode: 'opaque' })

    let w = UNITS, h = UNITS, scale = 1
    const size = () => {
      const cw = el.clientWidth || 1, ch = el.clientHeight || 1, dpr = Math.min(devicePixelRatio, 2), oldW = w, oldH = h
      scale = Math.min(cw, ch) / UNITS; w = cw / scale; h = ch / scale
      canvas.width = cw * dpr; canvas.height = ch * dpr
      data[0] = w; data[1] = h; data[2] = scale * dpr
      orbs.flat().forEach(p => { p.x *= w / oldW; p.y *= h / oldH })
    }
    const chance = (a: number, b: number) => a + Math.random() * (b - a)
    const orbs: Part[][] = Array.from({ length: ORBS }, (_, k) => {
      const a = k / ORBS * Math.PI * 2, x = w * (0.5 + 0.3 * Math.cos(a)), y = h * (0.5 + 0.25 * Math.sin(a))
      const part = (r: number, pull: number, leash: number, stretch: number, drag: number): Part =>
        ({ x: x + chance(-90, 90), y: y + chance(-90, 90), vx: chance(-0.15, 0.15), vy: chance(-0.15, 0.15), r, pull, leash, stretch, drag })
      return [part(120, 0, 1e9, 0, 0.9992),
        ...INNER.map(s => part(s * 1.475, chance(8e-4, 24e-4) / chance(0.8, 1.8), 270, 0.0017, 0.996)),
        ...RING.map(s => part(s * 1.34, chance(5e-4, 13e-4) / chance(1, 2.5), 330, 0.0007, 0.996))]
    })
    ro = new ResizeObserver(size); ro.observe(el); size()

    let held: Part | null = null, x = 0, y = 0
    const locate = (e: PointerEvent) => { const r = el.getBoundingClientRect(); x = (e.clientX - r.left) / scale; y = (e.clientY - r.top) / scale }
    on(el, 'pointerdown', e => {
      locate(e); el.setPointerCapture(e.pointerId)
      const near = orbs.map(o => o[0]).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]
      if (Math.hypot(near.x - x, near.y - y) < 260) held = near
    })
    on(el, 'pointermove', locate)
    on(el, 'pointerup', () => { held = null }); on(el, 'pointercancel', () => { held = null })

    /** Hitting a wall is not a stop: more than half the speed turns sideways, so the orb splats and then clings. */
    const wall = (p: Part) => {
      const keep = p.r * 0.35 + 9
      if (p.x < keep || p.x > w - keep) { if (p.x < keep ? p.vx < 0 : p.vx > 0) { p.vy = (p.vy + Math.abs(p.vx) * 0.55 * (p.vy < 0 ? -1 : 1)) * 0.9; p.vx = 0 } p.x = clamp(p.x, keep, w - keep) }
      if (p.y < keep || p.y > h - keep) { if (p.y < keep ? p.vy < 0 : p.vy > 0) { p.vx = (p.vx + Math.abs(p.vy) * 0.55 * (p.vx < 0 ? -1 : 1)) * 0.9; p.vy = 0 } p.y = clamp(p.y, keep, h - keep) }
    }
    const jitter = calm() ? 0 : 0.15 * PACE
    const step = () => {
      for (const orb of orbs) {
        const core = orb[0]
        if (held === core) { core.vx += (x - core.x) * 0.3; core.vy += (y - core.y) * 0.3; core.vx *= 0.6; core.vy *= 0.6 }
        // A very slight pull to the middle, or all orbs end up on the walls
        core.vx += (w / 2 - core.x) * 2e-5; core.vy += (h / 2 - core.y) * 2e-5
        for (const p of orb) {
          const dx = p.x - core.x, dy = p.y - core.y, d = Math.hypot(dx, dy), over = d > p.leash ? (d - p.leash) * p.stretch / d : 0
          p.vx = (p.vx - dx * (p.pull + over)) * p.drag; p.vy = (p.vy - dy * (p.pull + over)) * p.drag
          p.x += p.vx * PACE; p.y += p.vy * PACE
          wall(p)
        }
        // Surface tension: every particle keeps its distance to its nearest neighbour. Too far pulls, too close pushes harder.
        for (const a of orb) {
          let near = orb[0], best = Infinity
          for (const b of orb) { const d = Math.hypot(b.x - a.x, b.y - a.y); if (b !== a && d < best) { best = d; near = b } }
          const f = best > 0.01 ? (best - 67) * 0.0058 * (best > 67 ? 1 : 2.2) / best : 0
          a.vx += (near.x - a.x) * f + (Math.random() - 0.5) * jitter; a.vy += (near.y - a.y) * f + (Math.random() - 0.5) * jitter
        }
      }
      // Cores push each other apart, so the orbs share the surface.
      orbs.forEach(([a], i) => orbs.slice(i + 1).forEach(([b]) => {
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy)
        if (d > 254 || d < 0.1) return
        const f = (254 - d) * 0.02 / d
        a.vx -= dx * f; a.vy -= dy * f; b.vx += dx * f; b.vy += dy * f
      }))
    }

    let time = 0
    stop = loop(el, dt => {
      for (time += dt; time >= 1 / 60; time -= 1 / 60) step() // the rules are per frame at 60 fps
      orbs.forEach((orb, k) => {
        orb.forEach((p, i) => dots.set([p.x, p.y, p.r], (k * PARTS + i) * 4))
        // Only look at an orb near it. The mirror images lie outside the stage, their field does not reach further than this.
        const xs = orb.map(p => p.x), ys = orb.map(p => p.y)
        data.set([Math.min(...xs) - 240, Math.min(...ys) - 240, Math.max(...xs) + 240, Math.max(...ys) + 240], 4 + k * 4)
      })
      gpu.queue.writeBuffer(uniform, 0, data); gpu.queue.writeBuffer(storage, 0, dots)
      const encoder = gpu.createCommandEncoder()
      const pass = encoder.beginRenderPass({ colorAttachments: [{ view: context.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store' }] })
      pass.setPipeline(pipeline); pass.setBindGroup(0, group); pass.draw(3); pass.end()
      gpu.queue.submit([encoder.finish()])
    })
  }
  start().catch(refuse)
  return () => { gone = true; stop(); off(); ro?.disconnect(); device?.destroy(); unstyle(); el.replaceChildren() }
}
export default mount
