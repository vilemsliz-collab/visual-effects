import type { Mount } from '../../src/types'
import { calm, listener, loop, style } from '../../src/kit'
import { picture } from '../../src/media'

const TILE = 118, GAP = 9, PITCH = TILE + GAP, SIZE = PITCH * 3 - GAP
const GROW = 1.025, PUSH = 16, DELAY = 0.03   // scale of the active tile, how far others move, seconds per step of distance
const COLOURS = ['#ffb02e', '#ff7ac6', '#ff5f6d', '#ff8a3d', '#a06bff', '#ffb02e', '#ff5f6d', '#ff8a3d', '#ff7ac6']
/** Simple signs: funnel, tray, shield, dial */
const SIGNS = ['M20 24h36L42 42v14l-8 4V42z', 'M20 40v14h36V40M38 18v24M29 33l9 9 9-9', 'M38 16l18 7v14c0 12-8 19-18 23-10-4-18-11-18-23V23z', 'M38 18a20 20 0 1 0 .1 0M38 38l9-10']

const css = `
  & { background: #fff; }
  & .grid { position: absolute; left: 50%; top: 50%; width: ${SIZE}px; height: ${SIZE}px; touch-action: none; }
  & .light { position: absolute; left: 0; top: 0; width: 25%; height: 25%; transform: scale(4); transform-origin: 0 0; filter: blur(34px); pointer-events: none; }
  & .light i { position: absolute; width: 26px; height: 26px; border-radius: 50%; will-change: transform; }
  & .tile { position: absolute; width: ${TILE}px; height: ${TILE}px; border-radius: 24px; overflow: hidden; display: grid; place-items: center; will-change: transform; background: linear-gradient(135deg, #ffb02e, #ff5f6d 50%, #ff8a3d); }
  & .tile img { width: 100%; height: 100%; object-fit: cover; transition: transform 500ms cubic-bezier(.23, 1, .32, 1); }
  & .tile.on img { transform: scale(1.1); }
  & svg { width: 76px; height: 76px; fill: none; stroke: #fff; stroke-width: 6; stroke-linejoin: round; stroke-linecap: round; }`

const spring = (k: number, damping: number, x = 0) => {
  let v = 0
  return { goal: x, step(dt: number) { v += (-k * (x - this.goal) - damping * v) * dt; return x += v * dt } }
}

const mount: Mount = el => {
  const unstyle = style(el, css), grid = document.createElement('div')
  grid.className = 'grid'
  grid.innerHTML = `<div class="light">${COLOURS.map(c => `<i style="background:${c}"></i>`).join('')}</div>` + Array.from({ length: 9 }, (_, i) =>
    `<div class="tile" style="left:${i % 3 * PITCH}px;top:${Math.floor(i / 3) * PITCH}px">${i % 2 ? `<svg viewBox="0 0 76 76"><path d="${SIGNS[(i - 1) / 2]}"/></svg>` : `<img src="${picture(i + 1, 300)}" alt="" draggable="false">`}</div>`).join('')
  el.append(grid)
  const dots = [...grid.querySelectorAll<HTMLElement>('.light i')]
  const tiles = [...grid.querySelectorAll<HTMLElement>('.tile')].map((node, i) => ({
    node, col: i % 3, row: Math.floor(i / 3), size: spring(50, 40, 1), x: spring(80, 40), y: spring(80, 40), wait: 0, toX: 0, toY: 0,
  }))
  const midX = spring(22, 9, SIZE / 2), midY = spring(22, 9, SIZE / 2)
  const spots = dots.map((_, i) => ({ x: spring(7, 4.5, Math.cos(i * 0.7) * 32), y: spring(7, 4.5, Math.sin(i * 0.7) * 32), next: 0 }))

  let scale = 1
  const ro = new ResizeObserver(() => { scale = Math.min(el.clientWidth, el.clientHeight) * 0.78 / SIZE; grid.style.transform = `translate(-50%, -50%) scale(${scale})` })
  ro.observe(el)

  /** Which tile each pointer is on. One mouse, or several fingers at once. */
  const held = new Map<number, number>()
  const change = () => {
    const active = tiles.filter((_, i) => [...held.values()].includes(i))
    tiles.forEach(t => {
      const near = active.map(a => ({ a, steps: Math.abs(a.col - t.col) + Math.abs(a.row - t.row) })).sort((p, q) => p.steps - q.steps)[0]
      const on = near?.steps === 0
      t.node.classList.toggle('on', on); t.size.goal = on ? GROW : 1
      const dx = near ? t.col - near.a.col : 0, dy = near ? t.row - near.a.row : 0, d = Math.hypot(dx, dy) || 1
      // The push runs outwards: tiles further away start a little later.
      t.wait = near ? near.steps * DELAY : 0; t.toX = dx / d * PUSH; t.toY = dy / d * PUSH
    })
    if (active.length) {
      midX.goal = active.reduce((s, a) => s + a.col, 0) / active.length * PITCH + TILE / 2
      midY.goal = active.reduce((s, a) => s + a.row, 0) / active.length * PITCH + TILE / 2
    }
  }
  const { on, off } = listener()
  // Measured from the grid, not from the tiles: they move away under the pointer.
  const point = (e: PointerEvent) => {
    const r = grid.getBoundingClientRect(), col = Math.floor((e.clientX - r.left) / scale / PITCH), row = Math.floor((e.clientY - r.top) / scale / PITCH)
    const i = col >= 0 && col < 3 && row >= 0 && row < 3 ? row * 3 + col : -1
    if (held.get(e.pointerId) !== i) { held.set(e.pointerId, i); change() }
  }
  const leave = (e: PointerEvent) => { if (held.delete(e.pointerId)) change() }
  on(el, 'pointerdown', point); on(el, 'pointermove', point); on(el, 'pointerleave', leave); on(el, 'pointercancel', leave)
  on(el, 'pointerup', e => { if (e.pointerType !== 'mouse') leave(e) })

  const still = calm()
  const stop = loop(el, (dt, t) => {
    tiles.forEach(s => {
      s.wait -= dt
      if (s.wait <= 0) { s.x.goal = still ? 0 : s.toX; s.y.goal = still ? 0 : s.toY }
      s.node.style.transform = `translate(${s.x.step(dt)}px,${s.y.step(dt)}px) scale(${s.size.step(dt)})`
    })
    if (![...held.values()].some(i => i >= 0) && !still) {
      midX.goal = SIZE / 2 + Math.sin(t * 0.63) * SIZE * 0.38; midY.goal = SIZE / 2 + Math.sin(t * 0.47 + 1.3) * SIZE * 0.38
    }
    const x = midX.step(dt), y = midY.step(dt), swell = 130 + Math.sin(t * 0.63 + 0.7) * 35
    spots.forEach((s, i) => {
      if (!still && t > s.next) { s.x.goal = (Math.random() - 0.5) * 2 * swell; s.y.goal = (Math.random() - 0.5) * 2 * swell; s.next = t + 2.5 + Math.random() * 2.5 }
      dots[i].style.transform = `translate3d(${(x + s.x.step(dt)) / 4 - 13}px,${(y + s.y.step(dt)) / 4 - 13}px,0)`
    })
  })
  return () => { stop(); off(); ro.disconnect(); unstyle(); grid.remove() }
}
export default mount
