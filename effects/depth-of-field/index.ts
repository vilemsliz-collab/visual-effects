import * as THREE from 'three'
import type { Mount } from '../../src/types'
import { calm, chase, clamp, listener, loop, smooth } from '../../src/kit'
import { pictures, RATIO } from '../../src/media'

const LENS = 900                // camera distance: at z = 0 one unit is one pixel
const BLUR = 12, MAX = 20       // widest blur in use, and the widest the depth image can hold (pixels)
const NEAR = 380, FAR = 900     // the stretch of depth the pictures live in
const GROUND = '#101318'
const ground = new THREE.Color(GROUND).convertLinearToSRGB()

const cardVertex = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`
/** Cards draw two images at once: the picture, and how soft and how near each point is. */
const outputs = `layout(location = 0) out vec4 oColor; layout(location = 1) out vec4 oDepth;`
const cardFragment = `${outputs}
  uniform sampler2D uMap; uniform vec2 uSize; uniform vec3 uGround; uniform float uLight, uAlpha, uBlur, uDepth; in vec2 vUv;
  void main() {
    vec2 q = abs(vUv - .5) * uSize - uSize * .5 + 10.;
    float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - 10.;
    float a = (1. - smoothstep(-fwidth(d), 0., d)) * uAlpha;
    if (a < .003) discard;
    oColor = vec4(mix(uGround, texture(uMap, vUv).rgb, uLight), a);
    oDepth = vec4(uBlur, uDepth, 0., a);
  }`
/** The empty ground is furthest away and fully soft, so soft cards melt into it. */
const groundFragment = `${outputs} uniform vec3 uGround; void main() { oColor = vec4(uGround, 1.); oDepth = vec4(1., 0., 0., 1.); }`

const screenVertex = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`
/** Every point collects its surroundings. A neighbour counts when its own blur reaches this far. */
const blurFragment = `
  uniform sampler2D uScene, uDepths; uniform vec2 uStage; uniform float uReach, uShare; varying vec2 vUv;
  void main() {
    vec4 here = texture2D(uDepths, vUv), centre = texture2D(uScene, vUv);
    vec3 sum = centre.rgb * .02;
    float weight = .02, spill = 0.;
    for (float i = .5; i < 48.; i++) {
      float t = i / 48., r = t * uReach * uShare, a = i * 2.39996;
      vec2 uv = vUv + r * vec2(cos(a), sin(a)) / uStage;
      vec4 there = texture2D(uDepths, uv);
      float reach = there.r * ${MAX}.;
      // What lies behind can never blur over what is in front: sharp cards keep clean edges.
      if (there.g < here.g - .03) reach = min(reach, here.r * ${MAX}.);
      float w = t * smoothstep(r - 1., r + 1., reach * uShare);
      sum += texture2D(uScene, uv).rgb * w; weight += w; spill += w * step(.02, there.g);
    }
    gl_FragColor = vec4(sum / weight, uShare < 1. ? centre.a : min(1., spill * 4.));
  }`
/** Sharp points from the full-size scene, everything else from the soft copy. */
const mixFragment = `
  uniform sampler2D uScene, uDepths, uSoft; varying vec2 vUv;
  void main() {
    vec4 depth = texture2D(uDepths, vUv), soft = texture2D(uSoft, vUv);
    float amount = depth.g > .02 ? smoothstep(.2, 1., depth.r * ${MAX}.) : soft.a;
    gl_FragColor = vec4(mix(texture2D(uScene, vUv).rgb, soft.rgb, amount), 1.);
  }`

/** 0 in focus, 1 fully soft: grows towards the back, and a little when closer than the focus */
const outOfFocus = (z: number) => Math.max(clamp((40 - z) / 500), clamp((z - 180) / 220) * 0.8)

const mount: Mount = el => {
  const gl = new THREE.WebGLRenderer()
  gl.setPixelRatio(Math.min(devicePixelRatio, 2))
  el.append(gl.domElement)
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 10, 6000), plane = new THREE.PlaneGeometry()
  camera.position.z = LENS

  const cards = pictures(800).map((url, i) => {
    const uniforms = {
      uMap: { value: null as THREE.Texture | null }, uSize: { value: new THREE.Vector2() }, uGround: { value: ground },
      uLight: { value: 1 }, uAlpha: { value: 0 }, uBlur: { value: 1 }, uDepth: { value: 0 },
    }
    const map = new THREE.TextureLoader().load(url, t => { uniforms.uMap.value = t })
    const mesh = new THREE.Mesh(plane, new THREE.ShaderMaterial({ vertexShader: cardVertex, fragmentShader: cardFragment, glslVersion: THREE.GLSL3, transparent: true, depthTest: false, uniforms }))
    scene.add(mesh)
    return { a: i * 2.4, r: 0.17 + 0.17 * ((i * 0.618) % 1), z: i / 12, mesh, map, u: uniforms }
  })

  const target = (count = 1) => new THREE.WebGLRenderTarget(2, 2, { count, depthBuffer: false })
  const layers = target(2), rough = target(), soft = target(), [picture, depths] = layers.textures
  const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, more = {}) =>
    new THREE.ShaderMaterial({ vertexShader: screenVertex, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...more })
  const back = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), pass(groundFragment, { uGround: { value: ground } }, { glslVersion: THREE.GLSL3, transparent: true }))
  back.frustumCulled = false; back.renderOrder = -1e6; scene.add(back)
  const blur = pass(blurFragment, { uScene: { value: picture }, uDepths: { value: depths }, uStage: { value: new THREE.Vector2() }, uReach: { value: BLUR }, uShare: { value: 1 } })
  const compose = pass(mixFragment, { uScene: { value: picture }, uDepths: { value: depths }, uSoft: { value: soft.texture } })
  const screen = new THREE.Scene(), quad = new THREE.Mesh(back.geometry, blur); screen.add(quad); quad.frustumCulled = false
  const draw = (material: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) => { quad.material = material; gl.setRenderTarget(to); gl.render(screen, camera) }

  let w = 1, h = 1, cardW = 1
  const ro = new ResizeObserver(() => {
    w = el.clientWidth || 1; h = el.clientHeight || 1; cardW = Math.sqrt(w * h * 0.088 * RATIO)
    gl.setSize(w, h); layers.setSize(w * gl.getPixelRatio(), h * gl.getPixelRatio())
    rough.setSize(w, h); soft.setSize(w, h); blur.uniforms.uStage.value.set(w, h) // soft anyway: one pixel per pixel is enough
    camera.aspect = w / h; camera.fov = 2 * Math.atan(h / 2 / LENS) * 180 / Math.PI; camera.updateProjectionMatrix()
    cards.forEach(c => { c.mesh.scale.set(cardW, cardW / RATIO, 1); c.u.uSize.value.set(cardW, cardW / RATIO) })
  })
  ro.observe(el)

  let speed = 0, travel = 0, x = NaN, y = NaN
  const { on, off } = listener()
  on(el, 'pointermove', e => { const r = el.getBoundingClientRect(); x = e.clientX - r.left - w / 2; y = h / 2 - (e.clientY - r.top) })
  on(el, 'pointerleave', () => { x = NaN })
  on(el, 'wheel', e => { e.preventDefault(); speed = clamp(speed + e.deltaY * 2.6, -1500, 1500) }, { passive: false })

  const drift = calm() ? 0 : 26
  const stop = loop(el, dt => {
    speed *= Math.exp(-3 * dt); travel += (speed + drift) * dt
    const long = NEAR + FAR
    let hovered: typeof cards[number] | null = null
    for (const c of cards) {
      const z = (((c.z * long + travel) % long) + long) % long - FAR, p = c.mesh.position, k = LENS / (LENS - z)
      p.set(Math.cos(c.a) * c.r * w * 1.35, Math.sin(c.a) * c.r * h * 1.6, z); c.mesh.renderOrder = z
      if (Math.abs(x - p.x * k) < cardW * k / 2 && Math.abs(y - p.y * k) < cardW / RATIO * k / 2 && c.u.uAlpha.value > 0.5 && !(hovered && hovered.mesh.position.z > z)) hovered = c
    }
    for (const c of cards) {
      const z = c.mesh.position.z
      c.u.uAlpha.value = c.u.uMap.value ? smooth(-FAR, -FAR + 200, z) * (1 - smooth(NEAR - 160, NEAR, z)) : 0
      c.u.uLight.value = 0.45 + 0.55 * smooth(-FAR, 0, z)
      c.u.uBlur.value = chase(c.u.uBlur.value, c === hovered ? 0 : BLUR / MAX * outOfFocus(z), 7, dt)
      c.u.uDepth.value = 0.04 + 0.96 * (z + FAR) / long
    }
    gl.setRenderTarget(layers); gl.render(scene, camera)
    // A wide round, then a small one that fills the gaps between its samples.
    blur.uniforms.uScene.value = picture; blur.uniforms.uShare.value = 1; draw(blur, rough)
    blur.uniforms.uScene.value = rough.texture; blur.uniforms.uShare.value = 0.3; draw(blur, soft)
    draw(compose, null)
  })

  return () => {
    stop(); off(); ro.disconnect()
    cards.forEach(c => { c.map.dispose(); c.mesh.material.dispose() })
    ;[layers, rough, soft, blur, compose, back.material, back.geometry, plane].forEach(d => d.dispose())
    gl.dispose(); gl.forceContextLoss(); gl.domElement.remove()
  }
}
export default mount
