import { chromium } from 'playwright'
import { serve } from '../serve.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const server = serve(4193)
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } })
  page.setDefaultTimeout(60000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    window.mix = { clips: [], notes: 0 }
    const start = AudioBufferSourceNode.prototype.start,
      tone = OscillatorNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer && this.buffer.duration !== 5) window.mix.clips.push(this.buffer.duration)
      return start.apply(this, args)
    }
    OscillatorNode.prototype.start = function (...args) {
      window.mix.notes++
      return tone.apply(this, args)
    }
  })
  await page.goto('http://127.0.0.1:4193/')
  await page.getByText('New game').click()
  await page.waitForFunction(() => window.mix.clips.length >= 2 && window.mix.notes >= 6)
  const mix = await page.evaluate(() => window.mix)
  console.log(mix, errors)
  assert.deepEqual(errors, [])
  fs.writeFileSync(
    'game/tests/audio-results.txt',
    'Chrome intro playback • ' + JSON.stringify(mix) + ' • no page errors',
  )
} finally {
  await browser.close()
  server.close()
}
