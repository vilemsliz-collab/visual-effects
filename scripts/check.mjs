// Opens every effect: it must draw, move or react without errors, and leave nothing behind.
// node scripts/check.mjs [url] [name ...]
import { chromium } from 'playwright'
const [base = 'http://localhost:3010', ...only] = process.argv.slice(2)
const browser = await chromium.launch({ args: ['--use-angle=metal', '--ignore-gpu-blocklist'] })
const list = await browser.newPage(); await list.goto(base)
const ids = (await list.$$eval('#list > li', a => a.map(e => e.id))).filter(id => !only.length || only.includes(id))
await list.close()
let bad = 0
const one = async id => {
  const p = await browser.newPage({ viewport: { width: 1440, height: 860 } }), errors = []
  p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()))
  await p.goto(base)
  const before = await p.evaluate(() => document.querySelectorAll('*').length)
  await p.click(`#${id} .row`)
  await p.waitForSelector(`#${id} [data-running]`, { timeout: 15000 }).catch(() => errors.push('did not start'))
  await p.waitForTimeout(2500)
  const stage = p.locator(`#${id} .stage`)
  const blank = await stage.screenshot().then(b => b.length < 6000).catch(() => true)
  const box = await stage.boundingBox()
  if (box) {
    await p.mouse.move(box.x + box.width * .5, box.y + box.height * .5, { steps: 8 })
    await p.mouse.wheel(0, 300); await p.mouse.down(); await p.mouse.move(box.x + box.width * .65, box.y + box.height * .6, { steps: 8 }); await p.mouse.up()
    await p.waitForTimeout(500)
  }
  await p.evaluate(id => document.querySelector(`#${id} .row`).click(), id); await p.waitForTimeout(400)
  const left = await p.evaluate(() => document.querySelectorAll('*').length) - before
  const problems = [...errors.slice(0, 2), blank && 'looks blank', left && `${left} elements left behind`].filter(Boolean)
  if (problems.length) bad++
  console.log(`${problems.length ? '✗' : '✓'} ${id}${problems.length ? ' · ' + problems.join(' | ') : ''}`)
  await p.close()
}
const queue = [...ids]
await Promise.all([1, 2, 3].map(async () => { while (queue.length) { const id = queue.shift(); try { await one(id) } catch (e) { bad++; console.log(`✗ ${id} · ${e.message.slice(0, 160)}`) } } }))
await browser.close()
console.log(`${ids.length - bad}/${ids.length} fine`)
process.exit(bad ? 1 : 0)
