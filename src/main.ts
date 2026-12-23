import './style.css'
import type { Meta, Mount } from './types'

const metas = import.meta.glob<Meta>('../effects/*/meta.ts', { eager: true, import: 'default' })
const code = import.meta.glob<Mount>('../effects/*/index.ts', { import: 'default' })

const all = Object.entries(metas)
  .map(([path, meta]) => ({ ...meta, id: path.split('/').at(-2)!, load: code[path.replace('meta.ts', 'index.ts')] }))
  .sort((a, b) => a.no - b.no)

document.querySelector('#count')!.textContent = String(all.length)
const list = document.querySelector('#list')!
let close: (() => void) | null = null

const cell = (cls: string, text: string) => Object.assign(document.createElement('span'), { className: cls, textContent: text })

for (const fx of all) {
  const li = document.createElement('li')
  li.id = fx.id
  const row = document.createElement('button')
  row.className = 'row'
  row.setAttribute('aria-expanded', 'false')
  row.append(cell('no', String(fx.no).padStart(3, '0')), cell('name', fx.name), cell('technique', fx.technique))
  li.append(row)
  list.append(li)

  const open = async () => {
    close?.()
    const box = document.createElement('div')
    box.className = 'demo'
    const stage = Object.assign(document.createElement('div'), { className: 'stage' })
    box.append(stage, cell('hint', fx.hint))
    li.append(box)
    row.setAttribute('aria-expanded', 'true')
    history.replaceState(null, '', `#${fx.id}`)
    let stop: (() => void) | undefined, gone = false
    close = () => {
      gone = true; stop?.(); box.remove(); close = null
      row.setAttribute('aria-expanded', 'false')
      history.replaceState(null, '', location.pathname)
    }
    row.scrollIntoView({ block: 'start' })
    const mount = await fx.load()
    if (!gone) { stop = mount(stage); stage.dataset.running = '' }
  }
  row.onclick = () => (row.ariaExpanded === 'true' ? close?.() : void open())
  if (location.hash === `#${fx.id}`) void open()
}
addEventListener('keydown', e => { if (e.key === 'Escape') close?.() })
