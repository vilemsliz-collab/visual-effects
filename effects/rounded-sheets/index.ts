import type { Mount } from '../../src/types'
import { calm, listener, style } from '../../src/kit'
import { picture } from '../../src/media'
import { recede, slideSheet } from './sheets'

const mount: Mount = el => {
  const { on, off } = listener()
  const unstyle = style(el, `
    & { background: #2a1023; color: #2a1023; }
    & .scroll { height: 100%; overflow-y: auto; }
    & section { position: sticky; top: 0; height: 100%; }
    & section > div, & .call { height: 100%; padding: 40px; border-radius: 48px 48px 0 0; transform-origin: 50% 0; font: 800 16vw/1 system-ui; letter-spacing: -.05em; }
    & img { position: absolute; right: 40px; top: 40px; width: 56%; border-radius: 28px; }
    & .call { position: absolute; inset: 0; background: #2a1023; color: #f6f1e7; will-change: transform; }`)
  el.innerHTML = `<div class="scroll">${['#f6f1e7', '#8cbcff', '#ffcb2e', '#ff5f49'].map((c, i) => `<section><div style="background:${c}">${i + 1}<img src="${picture(i * 2)}" alt=""></div></section>`).join('')}</div><div class="call">Up</div>`
  const scroll = el.querySelector<HTMLElement>('.scroll')!, call = el.querySelector<HTMLElement>('.call')!
  const all = [...el.querySelectorAll('section')]
  const stops = calm() ? [] : all.slice(1).map((next, i) => recede(all[i].firstElementChild as HTMLElement, next, scroll))
  let up = false
  const sheet = slideSheet(p => { call.style.transform = `translate3d(0,${((1 - p) * 102).toFixed(3)}%,0)` }, () => {})
  on(el, 'click', () => { up = !up; sheet.go(up ? 1 : 0) })
  return () => { stops.forEach(f => f()); sheet.stop(); off(); el.innerHTML = ''; unstyle() }
}
export default mount
