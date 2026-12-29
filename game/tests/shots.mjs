import { chromium } from 'playwright'
import { serve } from '../serve.mjs'
const server = serve(4178)
let browser
try {
  browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('console', (m) => {
    if (m.type() !== 'warning' || !m.text().includes('FBXLoader'))
      console.log(m.type(), m.text().slice(0, 1300))
  })
  page.on('pageerror', (e) => console.log('ERROR', e))
  page.on('response', (r) => {
    if (!r.ok()) console.log('HTTP', r.status(), r.url())
  })
  await page.goto('http://127.0.0.1:4178/?qa=1')
  await page.waitForFunction(() => window.qa)
  await page.evaluate(async () => {
    await document.fonts.ready
    qa.draw()
  })
  const shot = async (name) => {
    await page.screenshot({ path: 'game/screenshots/' + name + '.jpg', quality: 91 })
    console.log(name, await page.evaluate(() => qa.engine.stats()))
  }
  await shot('title')
  await page.click('#start')
  await page.keyboard.press('Space')
  const shots = [
    ['arrival', 0, 13, 0, 0.21, 0],
    ['reception', 0.1, -1.1, 0.27, -0.12, 1],
    ['corridor', 0, -8.7, 0, -0.06, 2],
    ['ward', -3, -13, 1.12, -0.14, 3],
    ['theatre', -3, -23, 1.56, -0.16, 4],
    ['basement', 40, -1.4, 0, -0.14, 8],
    ['lab', 40, -13.65, 0, -0.1, 9],
    ['girl', -3, -13, 1.59, -0.16, 2],
    ['doctor', 0.82, -23, 1.57, -0.11, 4],
  ]
  for (const [name, x, z, yaw, pitch, stage] of shots) {
    if (process.argv[2] && !process.argv.slice(2).includes(name)) continue
    await page.evaluate(
      ({ name, x, z, yaw, pitch, stage }) => {
        const p = qa.p
        Object.assign(p, {
          x,
          z,
          yaw,
          pitch,
          stage,
          time: 17,
          taken: name === 'girl' ? [] : ['seen'],
          open: stage ? ['entry', 'ward', 'surgery', 'office', ...(stage >= 9 ? ['seal'] : [])] : [],
        })
        if (name === 'doctor')
          Object.assign(qa.h, { x: -3.43, z: -23, yaw: Math.PI / 2, state: 'chase', grace: 2 })
        else qa.h.reset(p)
        qa.step(2)
        document.getElementById('message').textContent = ''
        if (name === 'girl') qa.step(115)
        qa.draw()
        qa.draw()
        qa.draw()
        qa.draw()
        qa.draw()
        qa.draw()
        qa.draw()
        qa.draw()
      },
      { name, x, z, yaw, pitch, stage },
    )
    await shot(name)
    if (name === 'corridor') {
      for (const level of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) {
        await page.evaluate((l) => {
          qa.settings.level = l
          qa.draw()
        }, level)
        await shot('stage-' + level)
      }
    }
    if (name === 'girl') await page.keyboard.press('Space')
  }
} finally {
  await browser?.close()
  server.close()
}
