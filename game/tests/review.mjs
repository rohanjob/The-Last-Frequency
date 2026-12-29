import { chromium } from 'playwright'
import sharp from 'sharp'
import fs from 'node:fs'
import { serve } from '../serve.mjs'
const srv = serve(4195)
const dir = 'game/screenshots/review'
fs.mkdirSync(dir, { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage()
  page.on('pageerror', (e) => console.error(e))
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 300))
  })
  await page.goto('http://127.0.0.1:4195/?qa')
  await page.waitForFunction(() => window.qa, null, { timeout: 90000 })
  const fn = fs.readFileSync(
    new URL('./visibility.js', import.meta.url),
    'utf8',
  )
  await page.addScriptTag({
    content:
      'window.measure=function(){const view=qa.engine.inspect(),THREE=view.measurements,check=(' +
      fn +
      '); const c=view.renderer.domElement; return check.call({...view,w:c.width,h:c.height,render:()=>{}},qa.p.stage===4?view.doctor:view.hand,{night:true,person:qa.p.stage===4})}',
  })
  await page.click('#start')
  await page.keyboard.press('Escape')
  let tiles = []
  for (const [width, height] of [
    [960, 540],
    [540, 960],
  ]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => qa.engine.resize())
    for (const [i, [x, z, yaw, pitch, stage]] of [
      [0, 13, 0, 0.19, 0],
      [0, -9, 0, -0.04, 2],
      [160, -4, 0, -0.05, 10],
      [0.4, -23, 1.57, -0.09, 4],
    ].entries()) {
      const check = await page.evaluate(
        ({ x, z, yaw, pitch, stage }) => {
          Object.assign(qa.p, {
            x,
            z,
            yaw,
            pitch,
            stage,
            time: 13,
            open: ['entry', 'office', 'ward', 'surgery'],
            taken: ['seen'],
          })
          qa.h.reset(qa.p)
          if (stage === 4)
            Object.assign(qa.h, {
              x: -1.9,
              z: -23,
              yaw: 1.57,
              state: 'chase',
              grace: 2,
            })
          qa.step(1)
          qa.draw()
          const m = measure()
          return [
            m.whole,
            m.hero,
            m.heroBright,
            m.ground,
            m.say.map((s) => s.split(':')[0]),
          ].join(' ')
        },
        { x, z, yaw, pitch, stage },
      )
      const buf = await page.screenshot()
      await sharp(buf)
        .png()
        .toFile(dir + '/' + width + '-' + i + '.png')
      const w = width > height ? 352 : 198,
        h = width > height ? 198 : 352
      const sm = await sharp(buf).resize(w, h).png().toBuffer()
      const stat = await sharp(sm).greyscale().stats()
      console.log(width, i, stat.channels[0].mean.toFixed(1), check ?? '')
      tiles.push({ input: sm, left: i * w, top: width > height ? 0 : 198 })
    }
  }
  await sharp({
    create: { width: 1408, height: 550, channels: 3, background: '#000' },
  })
    .composite(tiles)
    .jpeg()
    .toFile(dir + '/sheet.jpg')
} finally {
  await browser.close()
  srv.close()
}
