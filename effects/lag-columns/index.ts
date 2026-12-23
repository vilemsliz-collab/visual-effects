import type { Mount } from '../../src/types'
import { calm, chase, clamp, listener, loop, style } from '../../src/kit'
import { picture, RATIO } from '../../src/media'

const COLS = 4, GAP = 16, PER = 6
const LEAD = 16        // how fast the leading column follows the scroll, per second
const SLOWER = 0.66    // every column further away follows at this share of the speed
const HAND_OVER = 5    // how fast the lead moves to another column, per second

const mount: Mount = el => {
  const unstyle = style(el, `
    & { background: #1a1c18; }
    & .cols { position: absolute; inset: 0 32px; display: grid; grid-template-columns: repeat(${COLS}, 1fr); gap: ${GAP}px; }
    & .col { display: grid; gap: ${GAP}px; align-content: start; will-change: transform; }
    & img { width: 100%; aspect-ratio: ${RATIO}; display: block; border-radius: 6px; }`)
  const box = document.createElement('div'); box.className = 'cols'
  const cols = Array.from({ length: COLS }, (_, c) => {
    const col = document.createElement('div'); col.className = 'col'
    for (let r = 0; r < PER; r++) col.append(Object.assign(new Image(), { src: picture(c + r * COLS), alt: '' }))
    box.append(col); return col
  })
  el.append(box)

  let max = 0, left = 0, width = 1
  const size = () => { max = Math.max(0, cols[0].offsetHeight + 64 - el.clientHeight); left = el.getBoundingClientRect().left; width = el.clientWidth }
  const ro = new ResizeObserver(size); ro.observe(el); ro.observe(cols[0])

  let goal = 0, lead = (COLS - 1) / 2, leadGoal = lead
  const at = new Float32Array(COLS), rate = new Float32Array(COLS).fill(LEAD)
  const { on, off } = listener()
  on(el, 'wheel', e => { e.preventDefault(); goal = clamp(goal + e.deltaY, 0, max) }, { passive: false })
  on(el, 'pointermove', e => { leadGoal = clamp(Math.floor(((e.clientX - left) / width) * COLS), 0, COLS - 1) }, { passive: true })

  const stop = loop(el, dt => {
    lead = chase(lead, leadGoal, HAND_OVER, dt)
    cols.forEach((col, c) => {
      rate[c] = LEAD * SLOWER ** Math.abs(c - lead)
      at[c] = calm() ? goal : chase(at[c], goal, rate[c], dt)
      col.style.transform = `translate3d(0, ${(32 - at[c]).toFixed(2)}px, 0)`
    })
  })
  return () => { stop(); off(); ro.disconnect(); box.remove(); unstyle() }
}
export default mount
