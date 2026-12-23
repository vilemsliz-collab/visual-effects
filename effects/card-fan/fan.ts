import { clamp, listener, Spring } from '../../src/kit'

const STEP = 4.6      // degrees between neighbours in the open hand
const AIR = 1.05      // distance between neighbours, in card widths, when there is room
const LATER = 0.16    // how much later each next card starts to open
const LIFT = 34       // px a chosen card rises
const ASIDE = 12      // px its neighbours make room

/**
 * A hand of cards. `open()` says how far the hand is open, 0..1, and may change at any time.
 * The hand turns round one far point below, so the cards form an arc like real ones.
 * Which card is chosen is worked out from the pointer's place in the hand, not from the
 * moving card, so a rising card can never slip from under the pointer and flicker.
 */
export function fanCards(hand: HTMLElement, els: HTMLElement[], open: () => number, /** How far below the closed pile waits, px */ below: () => number = () => 0) {
  const { on, off } = listener()
  const n = els.length
  const cards = els.map((el, i) => ({ el, i, k: i - (n - 1) / 2, o: new Spring(open(), 9), lift: new Spring(0, 14), side: new Spring(0, 12) }))
  let W = 1, w = 1, raf = 0, last = 0, gap = 1, chosen = -1

  const choose = (i: number) => {
    if (i === chosen) return
    chosen = i
    cards.forEach(c => {
      c.lift.goal = c.i === i ? 1 : 0
      c.side.goal = i < 0 || c.i === i ? 0 : Math.sign(c.i - i) * ASIDE / Math.abs(c.i - i)
    })
    wake()
  }
  const frame = (now: number) => {
    const dt = Math.min((now - last) / 1000, 1 / 30)
    last = now
    const p = open() * (1 + LATER * (n - 1)), deep = below()
    let busy = false
    const radius = gap / Math.sin(STEP * Math.PI / 180)
    for (const c of cards) {
      c.o.goal = clamp(p - LATER * c.i); c.o.step(dt); c.lift.step(dt); c.side.step(dt)
      busy ||= !c.o.still || !c.lift.still || !c.side.still
      const o = c.o.x, a = c.k * STEP * o, rad = a * Math.PI / 180
      const x = Math.sin(rad) * radius + c.side.x * o
      const y = (1 - Math.cos(rad)) * radius + (1 - o) * deep - c.lift.x * LIFT
      // Closed, the pile is not perfectly squared up.
      const r = a * (1 - c.lift.x) + (1 - o) * c.k * -1.7
      c.el.style.transform = `translate3d(${(x + (1 - o) * c.k * 5).toFixed(2)}px,${y.toFixed(2)}px,0) rotate(${r.toFixed(3)}deg)`
    }
    raf = busy ? requestAnimationFrame(frame) : 0
  }
  const wake = () => { if (!raf) { last = performance.now() - 16; raf = requestAnimationFrame(frame) } }
  const ro = new ResizeObserver(() => {
    W = hand.clientWidth; w = els[0].offsetWidth
    gap = Math.min(w * AIR, (W - w * 1.12) / (n - 1))
    wake()
  })
  ro.observe(hand)

  on(window, 'scroll', wake, { capture: true, passive: true })
  on(hand, 'pointermove', e => {
    if (e.pointerType !== 'mouse' || !(e.movementX || e.movementY)) return
    const r = hand.getBoundingClientRect(), x = e.clientX - r.left - W / 2
    const i = Math.round(x / gap + (n - 1) / 2)
    choose(cards[0].o.x > 0.5 && i >= 0 && i < n && Math.abs(x - (i - (n - 1) / 2) * gap) < w / 2 ? i : -1)
  })
  on(hand, 'pointerleave', () => choose(-1))
  wake()
  return () => { off(); ro.disconnect(); cancelAnimationFrame(raf); raf = 0; els.forEach(el => { el.style.transform = '' }) }
}
