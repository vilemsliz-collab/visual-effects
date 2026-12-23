import type { Mount } from '../../src/types'
import { calm, chase, clamp, loop, style } from '../../src/kit'

const TITLE = 64    // px of every card that stay visible under the next one
const LEAN = 5      // degrees while a card is on its way, left and right in turn
const SINK = 0.018  // how much a card shrinks for each card above it
const RATE = 12

const mount: Mount = el => {
  const words = ['First', 'Second', 'Third', 'Fourth']
  const drop = style(el, `
    & .scroll { position: absolute; inset: 0; overflow-y: auto; overscroll-behavior: contain; background: #101311; }
    & ol { width: min(64%, 720px); margin: 0 auto; border: 0; list-style: none; }
    & li { position: sticky; border: 0; }
    & .card { background: #fbfcfa; color: #151816; padding: 18px 28px; font: 26px/28px Georgia, serif; transform-origin: 50% 0; will-change: transform; box-shadow: 0 -1px 0 #15181626, 0 30px 60px -30px #000a; }`)
  const scroll = Object.assign(document.createElement('div'), { className: 'scroll', tabIndex: 0 })
  const list = document.createElement('ol')
  const cards = words.map(t => {
    const li = document.createElement('li'), card = Object.assign(document.createElement('div'), { className: 'card', textContent: t })
    li.append(card); list.append(li)
    return { li, card, lean: 1, sunk: 0 }
  })
  // The pile can only rest while its list goes on below it.
  const rest = document.createElement('li'); list.append(rest)
  scroll.append(list); el.append(scroll)
  let h = 1, start = 0, gap = 1
  const ro = new ResizeObserver(() => {
    h = el.clientHeight
    const top = h * 0.14, tall = h * 0.5
    gap = h * 0.62; start = h * 0.5
    list.style.paddingTop = `${start + top}px`; rest.style.height = `${h * 0.5}px`
    cards.forEach(({ li, card }, i) => {
      li.style.top = `${top + i * TITLE}px`; li.style.height = card.style.height = `${tall}px`
      li.style.marginBottom = `${i < cards.length - 1 ? gap - tall : 0}px`
    })
  })
  ro.observe(el)
  const stop = loop(el, dt => {
    // Where each card lands is known from the layout, so nothing is measured while scrolling.
    const landed = cards.map((_, i) => (scroll.scrollTop - start - i * (gap - TITLE)) / gap)
    cards.forEach((c, i) => {
      const lean = calm() ? 0 : clamp(-landed[i] * 1.6)
      const above = landed.slice(i + 1).reduce((s, v) => s + clamp(1 + v * 2), 0)
      c.lean = chase(c.lean, lean, RATE, dt); c.sunk = chase(c.sunk, above, RATE, dt)
      c.card.style.transform = `rotate(${c.lean * (i % 2 ? -LEAN : LEAN)}deg) scale(${1 - c.sunk * SINK})`
    })
  })
  return () => { stop(); ro.disconnect(); scroll.remove(); drop() }
}
export default mount
