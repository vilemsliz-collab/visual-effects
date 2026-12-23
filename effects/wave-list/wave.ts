import { chase, clamp, listener, loop } from '../../src/kit'

export interface WaveOptions {
  /** The element that scrolls */
  scroller: HTMLElement
  /** Lines in order. `at` 0..1 says how far to the right a line belongs. */
  lines: { el: HTMLElement; at: number }[]
  /** Width in px the lines may spread over */
  spread: () => number
  onActive?: (index: number) => void
  still?: boolean
}

const RIPPLE = 14   // px, at rest
const SWELL = 70    // px, at full scroll speed
const LENGTH = 11   // lines from crest to crest

/**
 * Lines sit where their own number puts them, and a wave runs through them. Scrolling
 * feeds the wave, stillness lets it die down. The list scrolls natively, so keyboard,
 * search in page and screen readers work as usual.
 */
export function waveList({ scroller, lines, spread, onActive, still }: WaveOptions) {
  const { on, off } = listener()
  let top = scroller.scrollTop, energy = 0, active = -1, width = spread(), height = scroller.clientHeight
  let tops: number[] = [], tall = 1
  const measure = () => {
    width = spread(); height = scroller.clientHeight
    // offsetTop ignores transforms, so measuring never disturbs the wave.
    tops = lines.map(l => l.el.offsetTop); tall = lines[0]?.el.offsetHeight ?? 1
  }
  const ro = new ResizeObserver(measure); ro.observe(scroller); measure()
  let speed = 0
  on(scroller, 'scroll', () => { const y = scroller.scrollTop; speed += Math.abs(y - top); top = y }, { passive: true })
  const stop = loop(scroller, (dt, t) => {
    energy = chase(energy, still ? 0 : clamp(speed / 60), speed ? 9 : 1.6, dt); speed = 0
    let best = -1, near = Infinity
    lines.forEach((l, i) => {
      const y = tops[i] + tall / 2 - top - height / 2, far = Math.abs(y) / (height / 2)
      if (Math.abs(y) < near) { near = Math.abs(y); best = i }
      if (far > 1.2) return
      const phase = ((i + top / tall) / LENGTH) * Math.PI * 2 - t * 0.7
      const x = l.at * width + (still ? 0 : Math.sin(phase) * (RIPPLE + SWELL * energy))
      l.el.style.transform = `translate3d(${Math.max(0, x + RIPPLE).toFixed(2)}px,0,0)`
      l.el.style.opacity = clamp((0.9 - far) / 0.24).toFixed(3)
    })
    if (best !== active) {
      lines[active]?.el.removeAttribute('data-active')
      lines[best]?.el.setAttribute('data-active', '')
      active = best; onActive?.(best)
    }
  })
  return () => {
    stop(); off(); ro.disconnect()
    lines.forEach(({ el }) => { el.style.transform = el.style.opacity = ''; el.removeAttribute('data-active') })
  }
}
