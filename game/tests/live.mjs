import { chromium } from 'playwright'
import { serve } from '../serve.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const server = serve(4180)
let browser
try {
  browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto('http://127.0.0.1:4180')
  await page.getByText('New game').click()
  await page.keyboard.press('Space')
  await page.waitForSelector('#hud', { state: 'visible' })
  console.log('mouse lock', await page.evaluate(() => !!document.pointerLockElement))
  await page.mouse.move(740, 360)
  await page.keyboard.down('w')
  await page.waitForTimeout(1250)
  await page.keyboard.up('w')
  await page.keyboard.press('p')
  await page.getByText('Save game').click()
  const p = await page.evaluate(() => JSON.parse(localStorage.getItem('halden.campaign.2')))
  console.log('real time walk', p.x, p.z, p.time, p.yaw)
  assert(p.z < 14)
  const output = []
  output.push(
    await page.evaluate(() => {
      const gl = document.querySelector('canvas').getContext('webgl2')
      return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    }),
  )
  for (const level of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) {
    await page.keyboard.press('Digit' + level)
    const fps = await page.evaluate(
      () =>
        new Promise((res) => {
          let n = 0,
            start = 0
          function frame(t) {
            n++
            if (n === 4) start = t
            if (n < 19) requestAnimationFrame(frame)
            else res(15000 / (t - start))
          }
          requestAnimationFrame(frame)
        }),
    )
    output.push('Level ' + level + ' • ' + fps.toFixed(1) + ' fps')
  }
  console.log(output, errors)
  assert.deepEqual(errors, [])
  fs.writeFileSync(
    'game/tests/performance.txt',
    'Headless Chrome ' +
      browser.version() +
      ' / 1280 × 720 / Balanced / approach, 15 frame sample per stage\n' +
      output.join('\n') +
      '\n',
  )
} finally {
  await browser?.close()
  server.close()
}
