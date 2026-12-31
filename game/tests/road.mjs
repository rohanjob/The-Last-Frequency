import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { serve } from '../serve.mjs'
const server = serve(4189)
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 1120, height: 630 } })
  const errors = []
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('Using built-in scenery'))
      errors.push(m.text().slice(0, 350))
  })
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(120000)
  const start = async () => {
    await page.goto('http://127.0.0.1:4189/?qa')
    await page.waitForFunction(() => window.qa)
    await page.getByRole('button', { name: 'Infinity Mode', exact: true }).click()
  }
  const step = (n) => page.evaluate((n) => qa.step(n), n)
  const press = (k) => page.keyboard.press(k)
  const walk = async (k, n) => {
    await page.keyboard.down(k)
    await step(n)
    await page.keyboard.up(k)
  }
  const shot = async (name) => {
    await page.evaluate(() => qa.draw())
    await page.screenshot({ path: 'game/screenshots/road-' + name + '.jpg', quality: 92 })
    console.log(
      name,
      await page.evaluate(() => [qa.endless.location, qa.endless.action, qa.p.x, qa.p.z]),
    )
  }
  const move = async (x, z, yaw = 0) => {
    await page.evaluate(
      ({ x, z, yaw }) => {
        Object.assign(qa.p, { x, z, yaw, pitch: -0.09 })
        qa.endless.land.stream(qa.p, qa.p.open)
        qa.endless.active = qa.endless.land.at(qa.p)
        qa.endless.high = false
        qa.step(3)
      },
      { x, z, yaw },
    )
  }
  await start()
  await step(3)
  await shot('relay')
  await walk('a', 74)
  await walk('w', 24)
  await press('e')
  assert.equal(await page.evaluate(() => qa.endless.ride?.id), 0)
  await walk('w', 135)
  await shot('drive')
  assert(await page.evaluate(() => qa.p.x > 16 && qa.endless.ride.speed > 15))
  await walk('w', 229)
  assert(await page.evaluate(() => qa.p.x > 122 && qa.endless.active.zone === 5))
  await shot('arrival')
  await walk('Space', 74)
  await press('p')
  await start()
  assert.equal(await page.evaluate(() => qa.endless.ride?.id), 0)
  await press('e')
  assert(await page.evaluate(() => !qa.endless.ride))
  await move(3.8, 12.8)
  await press('e')
  assert.equal(await page.evaluate(() => qa.endless.ride?.id), 1)
  await walk('w', 165)
  await shot('bike')
  assert(await page.evaluate(() => qa.p.z > 23 && qa.endless.height > 5))
  await walk('Space', 35)
  await press('e')
  assert(await page.evaluate(() => !qa.endless.ride))
  await move(144, 16)
  await shot('hospital')
  await walk('w', 162)
  await press('e')
  await walk('w', 55)
  assert(await page.evaluate(() => qa.endless.indoor))
  await step(39)
  await shot('fright')
  await step(55)
  await move(141, 0)
  await press('e')
  assert.equal(await page.evaluate(() => qa.endless.haunt), 1)
  await move(144, 4)
  await shot('ward')
  await walk('d', 91)
  await walk('w', 146)
  assert(await page.evaluate(() => qa.endless.high && qa.endless.height > qa.endless.active.y + 3))
  await walk('w', 22)
  await walk('a', 147)
  await walk('s', 71)
  await press('e')
  assert.equal(await page.evaluate(() => qa.endless.haunt), 2)
  await move(0, -49)
  await shot('woods')
  assert.deepEqual(errors, [])
  console.log('Vehicle travel, save restoration and hospital search passed')
} finally {
  await browser.close()
  server.close()
}
