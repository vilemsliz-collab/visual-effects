import type { Mount } from '../../src/types'
import { calm, clamp, style } from '../../src/kit'
import { fanCards } from './fan'

const mount: Mount = el => {
  const off = style(el, `
    & { overflow-y: auto; background: #f6f1e7; color: #2a1023; }
    & .run { height: 260%; }
    & .pin { position: sticky; top: 0; height: calc(100% / 2.6); display: grid; justify-items: center; align-items: center; overflow: clip; }
    & i { grid-area: 1 / 1; width: min(22vw, 300px); aspect-ratio: 3 / 4; padding: 24px; border-radius: 28px; font: 800 96px/1 system-ui; will-change: transform; }`)
  el.innerHTML = `<div class="run"><div class="pin">${['#ffcb2e', '#ff5f49', '#8cbcff', '#2a1023;color:#f6f1e7'].map((c, i) => `<i style="background:${c}">${i + 1}</i>`).join('')}</div></div>`
  const pin = el.querySelector<HTMLElement>('.pin')!
  const still = calm()
  const stop = fanCards(pin, [...pin.querySelectorAll('i')], () => still ? 1 : clamp(el.scrollTop / (el.clientHeight || 1) - 0.1))
  return () => { stop(); el.innerHTML = ''; off() }
}
export default mount
