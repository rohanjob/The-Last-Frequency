import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { serve } from '../serve.mjs'
const server = serve(4187)
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 1120, height: 630 } })
  page.setDefaultTimeout(120000)
  const errors = []
  page.on('pageerror', (e) => {
    console.error(e.message)
    errors.push(e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.error(m.text().slice(0, 400))
    }
  })
  const open = async () => {
    await page.goto('http://127.0.0.1:4187/?qa')
    await page.waitForFunction(() => window.qa)
  }
  const press = (k) => page.keyboard.press(k)
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const step = (n) => page.evaluate((n) => qa.step(n), n)
  const picture = async (name) => {
    await page.evaluate(() => qa.draw())
    await page.screenshot({ path: 'game/screenshots/endless-' + name + '.jpg', quality: 90 })
    console.log(
      name,
      await page.evaluate(() => [
        qa.endless.location,
        qa.endless.action,
        qa.engine.stats().calls,
        qa.engine.stats().triangles,
      ]),
    )
  }
  const walk = async (k, n) => {
    await page.keyboard.down(k)
    await step(n)
    await page.keyboard.up(k)
  }
  await open()
  await page.evaluate(() => localStorage.setItem('halden.campaign.2', '{"stage":9}'))
  await click('Infinity Mode')
  await step(3)
  await picture('relay')
  const checkScenery = async (names) => {
    const actual = await page.evaluate(() => {
      const block = qa.endless.active
      return block.details.children.filter(m => m.isInstancedMesh && m.count > 0).map(m => m.name)
    })
    for (const name of names) assert(actual.includes(name), 'Missing scenery ' + name)
  }
  await checkScenery(['wagon', 'chair', 'fern'])
  await walk('w', 119)
  await press('e')
  assert.equal(await page.evaluate(() => qa.endless.joined.length), 1)
  await walk('w', 106)
  assert(await page.evaluate(() => qa.p.z > 5.8 && qa.endless.action === 'Open door'))
  await press('e')
  await walk('w', 30)
  assert(await page.evaluate(() => qa.endless.indoor))
  await walk('d', 88)
  await walk('w', 150)
  assert(await page.evaluate(() => qa.endless.high && qa.endless.height > 3))
  await walk('a', 85)
  assert(await page.evaluate(() => qa.endless.team.squad.length === 1))
  await page.evaluate(() => (qa.p.yaw = Math.PI))
  await picture('upstairs')
  await page.evaluate(() => (qa.p.yaw = 0))
  await press('p')
  await click('Main menu')
  await open()
  await click('Infinity Mode')
  assert(
    await page.evaluate(
      () => qa.endless.high && qa.endless.joined.length === 1 && qa.p.open.includes('0,0'),
    ),
  )
  await walk('d', 85)
  await walk('s', 150)
  await walk('a', 88)
  await walk('s', 95)
  assert(await page.evaluate(() => !qa.endless.high && !qa.endless.indoor))
  await press('Tab')
  await page.screenshot({ path: 'game/screenshots/endless-map.jpg' })
  await click('Hollow Acre')
  assert(await page.evaluate(() => qa.endless.target.x < 0))
  await press('q')
  assert(await page.evaluate(() => qa.endless.distracted > qa.p.time))
  await page.evaluate(() => {
    const s = qa.endless
    s.distracted = s.delay = 0
    qa.p.hp = 1
    Object.assign(s.ghost, { x: qa.p.x, z: qa.p.z })
    qa.step(12)
  })
  assert(await page.evaluate(() => qa.p.hp === 100 && qa.mode === 'play' && qa.endless.catches > 0))
  await picture('close')
  await page.evaluate(() => {
    const s = qa.endless
    s.delay = 0
    Object.assign(qa.h, { x: qa.p.x, z: qa.p.z })
    qa.step(12)
  })
  await picture('doctor')
  await step(210)
  for (const [name, x, z] of [
    ['forest', 0, -48],
    ['graveyard', -48, 12],
    ['city', 96, 18],
    ['ridge', 0, 67],
    ['distant', 10100, 50],
  ]) {
    await page.evaluate(
      ({ x, z }) => {
        Object.assign(qa.p, { x, z, pitch: -0.04, yaw: 0 })
        qa.endless.target = undefined
        document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }))
        qa.step(55)
        document.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }))
      },
      { x, z },
    )
    assert.equal(await page.evaluate(() => qa.endless.land.places.size), 25)
    await picture(name)
    if (name === 'forest') await checkScenery(['cedar', 'snag', 'fern'])
    if (name === 'city') await checkScenery(['bin', 'chair', 'hydrant', 'wagon'])
    if (name === 'graveyard') await checkScenery(['angel'])
  }
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('halden.campaign.2')).stage), 9)
  await press('p')
  await click('Main menu')
  await click('New game')
  await press('Escape')
  await step(3)
  await page.evaluate(() => qa.draw())
  assert(await page.evaluate(() => !qa.endless && qa.p.stage === 0))
  assert.deepEqual(errors, [])
  console.log('Infinity mode and campaign isolation passed')
} finally {
  await browser.close()
  server.close()
}
