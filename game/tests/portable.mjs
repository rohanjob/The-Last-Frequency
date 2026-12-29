import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
    offline: true,
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (r.url().startsWith('http')) errors.push(r.url())
  })
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('Voice unavailable'))
      errors.push(m.text().slice(0, 120))
  })
  page.setDefaultTimeout(120000)
  await page.goto(pathToFileURL('The-Last-Frequency-realistic.html').href)
  await page.getByRole('button', { name: 'New game' }).click()
  await page.keyboard.press('Space')
  await page.locator('#hud').waitFor({ state: 'visible' })
  const sample = await page.evaluate(async () => {
    const gl = document.querySelector('#world').getContext('webgl2')
    const gpu = gl.getParameter(
      gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL,
    )
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
    // Allow both automatic quality adjustments before sampling.
    for (let j = 0; j < 100; j++) await frame()
    const start = await frame()
    for (let j = 0; j < 59; j++) await frame()
    return { gpu, width: gl.drawingBufferWidth, fps: (60000 / ((await frame()) - start)).toFixed(1) }
  })
  console.log(sample)
  assert.deepEqual(errors, [])
  console.log('Standalone game started offline')
} finally {
  await browser.close()
}
