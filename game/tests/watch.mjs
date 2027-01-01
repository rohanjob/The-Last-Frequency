import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { serve } from '../serve.mjs'
const server = serve(4192)
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 780 } })
  page.setDefaultTimeout(120000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 300))
  })
  await page.goto('http://127.0.0.1:4192/?qa')
  await page.waitForFunction(() => window.qa)
  await page.locator('#infinity').click()
  const step = (n) => page.evaluate((n) => qa.step(n), n)
  const shot = async (name) => {
    await page.evaluate(() => qa.draw())
    await page.screenshot({ path: 'game/screenshots/watch-' + name + '.jpg', quality: 94 })
    console.log(
      name,
      await page.evaluate(() => [
        qa.endless.location,
        qa.engine.stats().triangles,
        qa.endless.watcher?.stare,
      ]),
    )
  }
  await step(4)
  await page.keyboard.press('Tab')
  await page.screenshot({ path: 'game/screenshots/watch-atlas.jpg', quality: 94 })
  await page.locator('#magnify').click()
  const box = await page.locator('#atlas').boundingBox()
  await page.locator('#atlas').click({ position: { x: box.width * 0.75, y: box.height * 0.5 } })
  assert(await page.evaluate(() => Math.abs(qa.endless.target.x - 150) < 3))
  const goto = async (x, z, yaw = 0) =>
    page.evaluate(
      ({ x, z, yaw }) => {
        const r = qa.endless
        Object.assign(qa.p, { x, z, yaw, pitch: -0.08 })
        r.land.stream(qa.p, qa.p.open)
        r.active = r.land.at(qa.p)
        r.target = undefined
        qa.step(2)
      },
      { x, z, yaw },
    )
  await goto(0, 6.7)
  await page.keyboard.press('e')
  await step(25)
  await goto(0, 4.26)
  await step(45)
  await shot('hall')
  assert(await page.evaluate(() => !!qa.endless.watcher))
  await page.evaluate(() => (qa.p.yaw = Math.PI))
  await step(42)
  assert(await page.evaluate(() => !qa.endless.watcher))
  await goto(0, -48)
  await step(41)
  await shot('trail')
  assert(await page.evaluate(() => !!qa.endless.watcher))
  await page.keyboard.press('q')
  await step(3)
  assert(await page.evaluate(() => !qa.endless.watcher))
  await page.evaluate(() => {
    qa.endless.distracted = 0
    qa.endless.lastHall = ''
  })
  await goto(0, 4.26)
  await step(129)
  await shot('rush')
  assert(await page.evaluate(() => qa.engine.inspect().scene.getObjectByName('Watcher').visible))
  await step(65)
  await goto(0, 310)
  await shot('coast')
  await goto(0, 410)
  assert(await page.evaluate(() => qa.endless.flooded && !qa.endless.active.house))
  await goto(0, 864)
  assert(await page.evaluate(() => !qa.endless.flooded))
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  server.close()
}
