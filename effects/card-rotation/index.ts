import type { Mount } from '../../src/types'
import { calm, clamp, listener, loop, mix, Spring, style } from '../../src/kit'
import { picture } from '../../src/media'

const W = 600, H = 460, CARD_W = 264, CARD_H = 152
const PLACES = [{ x: 39, y: 26 }, { x: 310, y: 176 }, { x: 23, y: 258 }]  // front, back, middle
const SCALES = [1.1, 0.8, 0.93]
const HOLD = 4, MOVE = 0.8   // seconds a card stays in front, and seconds a change takes
const ARC = 0.65, PUSH = 14  // how far paths bulge outwards, how far others step aside
const COLOURS = ['#ffb02e', '#ff5f6d', '#ff5f6d', '#ff8a3d', '#ff8a3d', '#ffb02e', '#ff5f6d', '#ff8a3d', '#ff5f6d']
const CARDS = [{ title: 'Morning', people: 2, signs: 1 }, { title: 'Afternoon', people: 2, signs: 2 }, { title: 'Evening', people: 1, signs: 1 }]
const centre = { x: PLACES.reduce((s, p) => s + p.x, 0) / 3, y: PLACES.reduce((s, p) => s + p.y, 0) / 3 }

const css = `
  & { background: #fff; color: #162136; }
  & .board { position: absolute; left: 50%; top: 50%; width: ${W}px; height: ${H}px; }
  & .light { position: absolute; left: 0; top: 0; width: 25%; height: 25%; transform: scale(4); transform-origin: 0 0; filter: blur(15px); opacity: .75; pointer-events: none; }
  & .light i { position: absolute; width: 54px; height: 54px; will-change: transform; }
  & .card { position: absolute; left: 0; top: 0; width: ${CARD_W}px; height: ${CARD_H}px; padding: 16px 24px; border-radius: 24px; background: #fff; box-shadow: 0 2px 10px #1621361a; transition: box-shadow 400ms; will-change: transform; }
  & .card.on { box-shadow: 0 14px 40px #16213630; }
  & b { display: block; font: 500 20px/24px ui-sans-serif, system-ui, sans-serif; }
  & .line { position: relative; height: 8px; margin-top: 8px; border-radius: 2px; overflow: hidden; background: #dce1eb; }
  & .line + .line { width: calc(100% - 20px); }
  & .line::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, #ffb02e00, #ffb02e 15%, #ff5f6d 72%, #ff8a3d 92%, #a06bff00); opacity: 0; transition: opacity 550ms; }
  & .on .line::after { opacity: 1; animation: stream 2.4s -1.2s linear infinite; }
  & .team { display: flex; gap: 6px; margin-top: 16px; }
  & .team i { width: 48px; height: 48px; border-radius: 10px; background: linear-gradient(135deg, #ffb02e, #ff5f6d 50%, #ff8a3d) center / cover; transition: transform 350ms cubic-bezier(.23, 1, .32, 1); }
  @keyframes stream { from { transform: translateX(-100%); } to { transform: translateX(100%); } }
  @media (prefers-reduced-motion: reduce) { & .on .line::after { animation: none; } }`

const mount: Mount = el => {
  const unstyle = style(el, css.replaceAll('stream', 'stream' + Math.random().toString(36).slice(2, 8))), board = document.createElement('div')
  board.className = 'board'
  board.innerHTML = `<div class="light">${COLOURS.map(c => `<i style="background:radial-gradient(circle 27px, ${c}, transparent)"></i>`).join('')}</div>` + CARDS.map((c, n) =>
    `<div class="card"><b>${c.title}</b><div class="line"></div><div class="line"></div><div class="team">${Array.from({ length: c.people }, (_, i) => `<i style="background-image:url('${picture(n * 2 + i, 120)}')"></i>`).join('')}${'<i></i>'.repeat(c.signs)}</div></div>`).join('')
  el.append(board)
  const dots = [...board.querySelectorAll<HTMLElement>('.light i')]
  const cards = [...board.querySelectorAll<HTMLElement>('.card')].map((node, i) => {
    const at = { ...PLACES[i], s: 1 }
    return { node, at, from: at, to: at, bend: at, p: 1, vx: 0, vy: 0, dx: new Spring(0, 9), dy: new Spring(0, 9), team: [...node.querySelectorAll<HTMLElement>('.team i')] }
  })

  let order = [0, 1, 2], hovered = -1, wait = HOLD, light = PLACES[0]   // order[place] = card
  /** Send every card from wherever it is now to its new place. */
  const arrange = () => {
    const front = hovered < 0 ? order[0] : hovered, home = PLACES[order.indexOf(front)]
    light = home
    // Pointing at a card makes it the big one. The other two share the smaller sizes.
    const rest = [0, 2, 1].filter(place => order[place] !== front)
    cards.forEach((c, i) => {
      const place = order.indexOf(i), on = i === front, dx = PLACES[place].x - home.x, dy = PLACES[place].y - home.y, d = Math.hypot(dx, dy) || 1
      const push = hovered < 0 ? 0 : PUSH, s = hovered < 0 ? SCALES[place] : on ? 1.13 : place === rest[0] ? 0.93 : 0.8
      c.from = c.at; c.to = { x: PLACES[place].x + dx / d * push, y: PLACES[place].y + dy / d * push, s }
      // The path bulges away from the middle of the board, so cards go round each other.
      const mx = (c.from.x + c.to.x) / 2, my = (c.from.y + c.to.y) / 2, ox = mx - centre.x, oy = my - centre.y
      const far = Math.hypot(ox, oy) || 1, way = Math.hypot(c.to.x - c.from.x, c.to.y - c.from.y) * ARC * 0.7
      c.bend = { x: mx + ox / far * way, y: my + oy / far * way, s }
      c.p = 0
      // The path sets off at full speed. The springs take up the difference to the speed the card has now.
      c.dx.x = c.dy.x = 0
      c.dx.v = c.vx - (c.bend.x - c.from.x) * 10 / MOVE; c.dy.v = c.vy - (c.bend.y - c.from.y) * 10 / MOVE
      c.node.classList.toggle('on', on); c.node.style.zIndex = String(on ? 3 : s > 0.9 ? 2 : 1)
      c.team.forEach((t, n) => {
        const open = hovered === i
        t.style.transitionDelay = `${open ? n * 45 : (c.team.length - 1 - n) * 20}ms`
        t.style.transform = open ? `translateX(${(n - (c.team.length - 1) / 2) * 4}px) scale(1.06)` : ''
      })
    })
  }
  const { on, off } = listener()
  cards.forEach((c, i) => on(c.node, 'pointerenter', () => { if (hovered !== i) { hovered = i; arrange() } }))
  on(board, 'pointerleave', () => { if (hovered >= 0) { hovered = -1; wait = HOLD; arrange() } })
  const ro = new ResizeObserver(() => { board.style.transform = `translate(-50%, -50%) scale(${Math.min(el.clientWidth / W, el.clientHeight / H) * 0.88})` })
  ro.observe(el); arrange()

  const spring = (k: number, damping: number, x = 0) => { let v = 0; return (goal: number, dt: number) => { v += (-k * (x - goal) - damping * v) * dt; return x += v * dt } }
  const midX = spring(8, 2.5, W / 2), midY = spring(8, 2.5, H / 2), spots = dots.map(() => [spring(5, 1.4), spring(5, 1.4)])
  const still = calm(), { sin, cos } = Math
  const stop = loop(el, (dt, t) => {
    if (hovered < 0 && !still && (wait -= dt) < 0) { wait = HOLD; order = [order[1], order[2], order[0]]; arrange() }
    cards.forEach(c => {
      c.p = still ? 1 : clamp(c.p + dt / MOVE)
      const e = 1 - (1 - c.p) ** 5, u = 1 - e, { from: a, bend: b, to: z } = c
      const x = u * u * a.x + 2 * u * e * b.x + e * e * z.x + (still ? 0 : c.dx.step(dt)), y = u * u * a.y + 2 * u * e * b.y + e * e * z.y + (still ? 0 : c.dy.step(dt))
      if (dt) { c.vx = (x - c.at.x) / dt; c.vy = (y - c.at.y) / dt }
      c.at = { x, y, s: mix(a.s, z.s, e) }
      c.node.style.transform = `translate(${c.at.x}px,${c.at.y}px) scale(${c.at.s})`
    })
    // The light wanders, and leans 60% towards the card in front.
    const T = still ? 0 : t, x = midX(mix(W / 2 + sin(T * 0.82) * 70, light.x + CARD_W / 2, 0.6), dt), y = midY(mix(H / 2 - sin(T * 0.61 + 1.3) * 55, light.y + CARD_H / 2, 0.6), dt)
    const swell = 140 + sin(T * 0.57 + 0.7) * 30
    dots.forEach((dot, i) => {
      const fx = T * (0.18 + i * 0.05) + i * 0.7, fy = T * (0.15 + i * 0.057) + i * 1.05 + 1.1, ax = swell * (0.55 + i % 5 * 0.14), ay = swell * (0.6 + (i + 2) % 5 * 0.1)
      const sx = spots[i][0]((sin(fx) + sin(fx * 2.618 + 0.9) * 0.28) * ax, dt), sy = spots[i][1]((cos(fy) + cos(fy * 1.732 + 1.3) * 0.28) * ay, dt)
      dot.style.transform = `translate3d(${(x + sx) / 4 - 27}px,${(y + sy) / 4 - 27}px,0)`
    })
  })
  return () => { stop(); off(); ro.disconnect(); unstyle(); board.remove() }
}
export default mount
