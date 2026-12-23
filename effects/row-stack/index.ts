import type { Mount } from '../../src/types'
import { listener, style } from '../../src/kit'
import { picture } from '../../src/media'

const ROW = 98, GAP = 8
const PEEK = 22  // how far each stacked row shows below the one above
const ROWS = ['Glass studies', 'Paper machines', 'Night signals', 'Soft geometry', 'Field notes', 'Slow colour', 'Loose type', 'Moving stills', 'Small rooms', 'Warm metal', 'Open grid', 'Last light', 'Quiet tools', 'New weather']

const css = `
  & { background: #0b0d11; color: #e9edf3; }
  & ul { list-style: none; position: absolute; inset: 24px 0 0; width: min(420px, 100% - 32px); margin: auto; display: flex; flex-direction: column; gap: ${GAP}px;
    padding-bottom: ${PEEK * 2}px; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none; isolation: isolate; }
  & li { flex: none; border: 0; transform-origin: 50% 0; }
  & button { display: flex; gap: 12px; width: 100%; height: ${ROW}px; padding: 16px; overflow: hidden; text-align: left; border-radius: 10px; background: #1b2129; transition: background-color 160ms; }
  & button:hover { background: #242b35; }
  & img { width: 66px; height: 66px; border-radius: 10px; object-fit: cover; }
  & small { display: block; font-size: inherit; color: #8a919c; }`

const mount: Mount = el => {
  const unstyle = style(el, css), list = document.createElement('ul')
  list.innerHTML = ROWS.map((name, i) => `<li><button><img src="${picture(i, 200)}" alt=""><span>${name}<small>One line about this project</small></span></button></li>`).join('')
  el.append(list)
  const rows = [...list.children] as HTMLElement[], texts = rows.map(r => r.querySelector('span')!)

  let raf = 0
  const update = () => {
    raf = 0
    const line = list.clientHeight - ROW - PEEK * 2  // the last full row sits here, the stack begins below it
    const overflows = rows.length * (ROW + GAP) - GAP > list.clientHeight
    rows.forEach((row, i) => {
      const y = i * (ROW + GAP) - list.scrollTop
      const over = overflows ? Math.max(0, (y - line) / (ROW + GAP)) : 0  // how many rows too low
      if (!over) { row.style.cssText = ''; texts[i].style.opacity = ''; return }
      const depth = Math.min(over, 3), scale = 1 - 0.14 * depth
      const bottom = line + ROW + PEEK * Math.min(depth, 2)
      const s = row.style
      s.transform = `translate3d(0,${bottom - ROW * scale - y}px,0) rotate(${(i % 2 ? 1 : -1) * Math.min(over, 1) * 1.2}deg) scale(${scale})`
      s.opacity = String(Math.min(1, Math.max(0, 3 - over)))
      s.pointerEvents = over >= 3 ? 'none' : ''
      s.zIndex = String(-i)
      texts[i].style.opacity = String(Math.max(0, 1 - 1.6 * over))  // only clean edges peek out
    })
  }
  const ask = () => { raf ||= requestAnimationFrame(update) }
  const { on, off } = listener()
  on(list, 'scroll', ask, { passive: true })
  // Tabbing into the stack pulls that row out of it.
  on(list, 'focusin', e => {
    if ((e.target as Element).matches(':focus-visible')) list.scrollTop = rows.findIndex(r => r.contains(e.target as Node)) * (ROW + GAP)
  })
  const ro = new ResizeObserver(ask); ro.observe(list); update()
  return () => { cancelAnimationFrame(raf); off(); ro.disconnect(); unstyle(); list.remove() }
}
export default mount
