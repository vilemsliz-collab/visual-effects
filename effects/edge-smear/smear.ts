import * as THREE from 'three'

/** Share of the stage height that bends, top and bottom */
export const BAND = 0.11
const STRETCH = 1.5, WIDEN = 0.24

/**
 * The bend, in stage coordinates 0..1 with y up. Shader and pointer use the same formula,
 * so a click lands on what is seen. `k` 0..1 is the strength.
 */
export function unsmear(x: number, y: number, k: number): [number, number] {
  const d = Math.min(y, 1 - y), t = Math.max(0, 1 - d / BAND), s = t * t * (3 - 2 * t) * k
  const inner = d < BAND ? BAND - (BAND - d) / (1 + STRETCH * s) : d
  return [0.5 + (x - 0.5) / (1 + WIDEN * s), y < 0.5 ? inner : 1 - inner]
}

const fragment = `
  uniform sampler2D uScene; uniform float uForce, uShear; varying vec2 vUv;
  vec2 bend(vec2 uv, float k) {
    float d = min(uv.y, 1. - uv.y), t = max(0., 1. - d / ${BAND.toFixed(3)}), s = t * t * (3. - 2. * t) * k;
    float inner = d < ${BAND.toFixed(3)} ? ${BAND.toFixed(3)} - (${BAND.toFixed(3)} - d) / (1. + ${STRETCH.toFixed(2)} * s) : d;
    return vec2(.5 + (uv.x - .5) / (1. + ${WIDEN.toFixed(2)} * s) + uShear * s * t, uv.y < .5 ? inner : 1. - inner);
  }
  void main() {
    float d = min(vUv.y, 1. - vUv.y);
    vec3 col;
    if (d >= ${BAND.toFixed(3)} || uForce < .002) col = texture2D(uScene, vUv).rgb;
    else {
      // Eleven looks between a weak and a strong bend, red to blue: a spectrum, not three ghosts.
      float open = 1. - d / ${BAND.toFixed(3)};
      vec3 sum = vec3(0.), weight = vec3(0.);
      for (int i = 0; i < 11; i++) {
        float f = float(i) / 10.;
        vec3 w = max(vec3(1. - 2. * f, 1. - abs(2. * f - 1.), 2. * f - 1.), 0.) + .04;
        sum += texture2D(uScene, bend(vUv, uForce * (1. + (f - .5) * 1.1 * open))).rgb * w; weight += w;
      }
      col = sum / weight;
    }
    gl_FragColor = vec4(col, 1.);
    #include <colorspace_fragment>
  }`

/** Draw the scene into `target`, then call `draw`. */
export class Smear {
  target = new THREE.WebGLRenderTarget(2, 2, { samples: 4, type: THREE.HalfFloatType })
  force = { value: 1 }
  shear = { value: 0 }
  private scene = new THREE.Scene()
  private cam = new THREE.Camera()
  private quad: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  constructor() {
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: fragment, depthTest: false, depthWrite: false,
      uniforms: { uScene: { value: this.target.texture }, uForce: this.force, uShear: this.shear },
    }))
    this.quad.frustumCulled = false
    this.scene.add(this.quad)
  }
  setSize(w: number, h: number) { this.target.setSize(w, h) }
  draw(gl: THREE.WebGLRenderer) { gl.setRenderTarget(null); gl.render(this.scene, this.cam) }
  dispose() { this.target.dispose(); this.quad.geometry.dispose(); this.quad.material.dispose() }
}
