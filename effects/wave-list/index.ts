import type { Mount } from '../../src/types'
import { calm, style } from '../../src/kit'
import { waveList } from './wave'

/** Three made-up plans: label and first column of fifteen */
const LINES: [string, number, boolean?][] = [
  ['Build a boat', 0, true], ['Draw the hull', 1], ['Find the right wood', 1], ['Measure everything twice', 2],
  ['Cut the ribs', 4], ['Steam the planks', 5], ['Glue, clamp and wait', 7], ['Sand it smooth', 9],
  ['Paint and paint again', 10], ['First day on the water', 12],
  ['Plant a garden', 0, true], ['Watch where the sun goes', 1], ['Choose the seeds', 2], ['Turn the soil', 3], ['Sow in rows', 5],
  ['Water every evening', 5], ['Pull the weeds', 7], ['Build a small fence', 8], ['Pick the first tomatoes', 10],
  ['Save seeds for next year', 12], ['Rest over the winter', 13],
  ['Cross the mountains', 0, true], ['Read the map', 1], ['Pack less than you think', 3], ['Start before sunrise', 5], ['Climb to the pass', 7],
  ['Eat with a view', 9], ['Walk down slowly', 11], ['Sleep very well', 13],
]

const mount: Mount = el => {
  const unstyle = style(el, `
    & { background: #fff; color: #6b6b6b; }
    & ul { position: relative; height: 100%; overflow-y: auto; list-style: none; padding: calc(50vh - 80px) 48px; scrollbar-width: none; }
    & li { border: 0; width: max-content; font: 500 34px/52px ui-sans-serif, system-ui, sans-serif; letter-spacing: -.02em; }
    & li[data-case] { font-weight: 800; color: #000; }
    & li[data-active] { color: #000; }`)
  const ul = document.createElement('ul')
  const lines = LINES.map(([text, start, head]) => {
    const li = Object.assign(document.createElement('li'), { textContent: text })
    if (head) li.dataset.case = ''
    ul.append(li)
    return { el: li, at: Math.max(0, start - 1) / 15 }
  })
  el.append(ul)
  const stop = waveList({ scroller: ul, lines, spread: () => ul.clientWidth * 0.5, still: calm() })
  return () => { stop(); ul.remove(); unstyle() }
}
export default mount
