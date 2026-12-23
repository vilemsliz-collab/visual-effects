import type { Mount } from '../../src/types'
import { listener, style } from '../../src/kit'
import { picture } from '../../src/media'
import { growPill } from './pill'

const mount: Mount = el => {
  const { on, off } = listener()
  const unstyle = style(el, `
    & { background: #8cbcff; color: #2a1023; }
    & img { position: absolute; left: 12%; top: 8%; width: 76%; border-radius: 28px; }
    & nav { position: absolute; left: 50%; bottom: 24px; width: 420px; margin-left: -210px; display: grid; justify-items: center; align-items: end; }
    & nav > * { grid-area: 1 / 1; }
    & .plate { width: 100%; height: 100%; background: #2a1023; will-change: transform; }
    & .panel { position: relative; width: 100%; padding: 24px 24px 80px; color: #f6f1e7; font: 700 44px/54px system-ui; }
    & .panel a { display: block; }
    & .pill { position: relative; width: 132px; height: 56px; color: #f6f1e7; font: 600 17px/1 system-ui; }`)
  el.innerHTML = `<img src="${picture(2)}" alt=""><nav><div class="plate"></div><div class="panel"><a>Work</a><a>Journal</a><a>Shop</a><a>About</a></div><button class="pill" aria-expanded="false">Menu</button></nav>`
  const get = (s: string) => el.querySelector<HTMLElement>(s)!
  const button = get('.pill')
  const pill = growPill(get('.plate'), get('.panel'), button, { pill: 28, panel: 32 })
  on(button, 'click', () => {
    const open = button.ariaExpanded !== 'true'
    button.ariaExpanded = String(open); button.textContent = open ? 'Close' : 'Menu'
    pill.set(open)
  })
  return () => { pill.stop(); off(); el.innerHTML = ''; unstyle() }
}
export default mount
