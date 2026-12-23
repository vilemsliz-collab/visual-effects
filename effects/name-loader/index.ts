import type { Mount } from '../../src/types'
import { calm, listener, style } from '../../src/kit'
import { picture } from '../../src/media'

const MIN = 900, MAX = 2500  // milliseconds: the name stays long enough to be read, and never waits longer than this

const css = `
  & { background: #0b0d11; color: #e9edf3; cursor: pointer; }
  & .page { position: absolute; inset: 0; display: flex; flex-wrap: wrap; align-content: start; gap: 16px; padding: 16px; overflow: hidden; }
  & p { flex: 1 1 300px; padding: 16px; font-size: 28px; line-height: 34px; letter-spacing: -.01em; text-wrap: pretty; }
  & b { font-weight: 400; color: #7db1ff; }
  & .pictures { flex: 2 1 500px; min-width: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 16px; align-content: start; }
  & img { width: 100%; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 10px; }
  & .loader { position: absolute; inset: 0; display: grid; place-items: center; background: #0b0d11; }
  & .loader span { font-size: clamp(56px, 6vw, 84px); line-height: 1.2; transform-origin: 0 0; will-change: transform; }`

const mount: Mount = el => {
  const unstyle = style(el, css)
  el.innerHTML = `<div class="page"><p><b>Hello</b> and welcome. This sentence has been waiting for its first word.</p>
    <div class="pictures">${[0, 1, 2, 3, 4, 5].map(i => `<img src="${picture(i)}" alt="">`).join('')}</div></div>`
  const word = el.querySelector('b')!, sentence = el.querySelector('p')!, images = [...el.querySelectorAll('img')]
  let clear = () => {}

  const play = () => {
    clear()
    // Only an overlay: the page underneath is complete the whole time.
    const loader = document.createElement('div'), name = document.createElement('span')
    loader.className = 'loader'; name.textContent = word.textContent; loader.append(name); el.append(loader)
    let left = false, timers: number[] = [], moves: Animation[] = []
    clear = () => { left = true; timers.forEach(clearTimeout); moves.forEach(m => m.cancel()); word.style.visibility = ''; loader.remove() }

    const leave = () => {
      if (left) return
      left = true
      const done = () => { word.style.visibility = ''; loader.remove() }
      if (calm()) { moves = [loader.animate({ opacity: [1, 0] }, { duration: 240, fill: 'forwards' })]; moves[0].onfinish = done; return }
      // The real word is measured, then hidden until the big one has landed exactly on it.
      const a = name.getBoundingClientRect(), b = word.getBoundingClientRect()
      word.style.visibility = 'hidden'
      const travel = name.animate(
        { transform: ['none', `translate(${b.left - a.left}px,${b.top - a.top}px) scale(${b.width / a.width})`], color: ['#e9edf3', '#7db1ff'] },
        { duration: 900, easing: 'cubic-bezier(.77, 0, .175, 1)', fill: 'forwards' })
      travel.onfinish = done
      moves = [
        travel,
        loader.animate({ backgroundColor: ['#0b0d11', '#0b0d1100'] }, { duration: 700, easing: 'ease', fill: 'forwards' }),
        sentence.animate([{ opacity: 0 }, { opacity: 0, offset: 0.7 }, { opacity: 1 }], { duration: 900 }),
      ]
    }
    const born = performance.now()
    timers.push(setTimeout(leave, MAX))
    void Promise.allSettled(images.map(i => i.decode())).then(() => { if (!left) timers.push(setTimeout(leave, MIN - (performance.now() - born))) })
  }
  const { on, off } = listener()
  on(el, 'click', play)
  play()
  return () => { clear(); off(); unstyle(); el.replaceChildren() }
}
export default mount
