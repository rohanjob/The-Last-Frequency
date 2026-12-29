import { chromium } from 'playwright'
import { serve } from '../serve.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const server = serve(4179)
const errors = [],
  log = []
const record = (...args) => {
  console.log(...args)
  log.push(args.join(' '))
}
let browser, page
try {
  browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
  page = await browser.newPage({ viewport: { width: 1152, height: 648 } })
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.setDefaultTimeout(40000)
  const open = async () => {
    await page.goto('http://127.0.0.1:4179/?qa')
    await page.waitForFunction(() => window.qa)
  }
  const press = (k) => page.keyboard.press(k)
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const state = () =>
    page.evaluate(() => [
      qa.mode,
      qa.p.stage,
      qa.p.x.toFixed(2),
      qa.p.z.toFixed(2),
      qa.p.hp,
      qa.h.state,
      qa.h.x.toFixed(1),
      qa.h.z.toFixed(1),
      qa.near(),
      qa.clip,
    ])
  const step = (n) => page.evaluate((n) => qa.step(n), n)
  const check = async (mode, stage) => {
    let s = await state()
    assert.equal(s[0], mode, s.join())
    if (stage != null) assert.equal(s[1], stage, s.join())
  }
  const shot = async (name) => {
    if (process.env.FAST && !['fright', 'dead-air', 'on-the-air'].includes(name)) return
    await page.evaluate(() => qa.draw())
    await page.screenshot({ path: 'game/screenshots/' + name + '.jpg', quality: 93 })
  }
  async function go(x, z, run = false) {
    const result = await page.evaluate(
      ([x, z, run]) => {
        const p = qa.p
        function key(code, d) {
          document.dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { code }))
        }
        if (run) key('ShiftLeft', 1)
        key('KeyW', 1)
        let j = 0
        while (j++ < 950 && Math.hypot(p.x - x, p.z - z) > 0.085 && qa.mode === 'play') {
          p.yaw = Math.atan2(p.x - x, p.z - z)
          qa.step(1)
        }
        key('KeyW', 0)
        key('ShiftLeft', 0)
        return j
      },
      [x, z, run],
    )
    if (result > 950 || !['play', 'clip'].includes((await state())[0]))
      throw Error('Route failed to ' + x + ',' + z + ' at ' + (await state()))
  }
  const aim = (x, z) =>
    page.evaluate(
      ([x, z]) => {
        qa.p.yaw = Math.atan2(qa.p.x - x, qa.p.z - z)
      },
      [x, z],
    )
  async function use(id, x, z) {
    await aim(x, z)
    const s = await state()
    assert.equal(s[8], id, 'Expected ' + id + ' got ' + s)
    await press('e')
    record('Use', id, ...(await state()).slice(0, 6))
  }
  async function tune(value) {
    await page.locator('#slider').evaluate((e, v) => {
      e.value = v
      e.dispatchEvent(new Event('input'))
    }, value)
    await click('Lock signal')
  }
  await open()
  await click('Chapters')
  assert.equal(await page.locator('#panel button:disabled').count(), 2)
  await click('Back')
  record('Both later chapters locked')
  await click('Controls')
  await click('Back')
  await click('Settings')
  await page.selectOption('#quality', { index: 2 })
  await click('Back')
  await click('New game')
  await check('clip', 0)
  await step(105)
  await shot('opening')
  await press('Escape')
  await press('f')
  assert.equal(await page.evaluate(() => qa.p.light), false)
  await press('f')
  await press('c')
  assert(await page.evaluate(() => qa.p.crouch))
  await press('c')
  await press('b')
  assert.equal(await page.evaluate(() => qa.p.cells), 0)
  await page.keyboard.down('w')
  await step(820)
  await page.keyboard.up('w')
  assert((await page.evaluate(() => qa.p.z)) > 0.39)
  record('Closed door collision passed')
  await use('entry', 0, 0)
  await go(0, -1.7)
  await aim(-1, -6)
  await shot('lobby')
  await go(0, -6)
  await go(4, -6)
  await use('locker4_-7.35', 4, -7)
  assert(await page.evaluate(() => !!qa.p.hidden))
  await press('e')
  await go(0, -6)
  await go(0, -13)
  await go(-0.63, -13)
  await use('ward', -2, -13)
  assert(!(await page.evaluate(() => qa.p.open.includes('ward'))))
  await go(0.61, -13)
  await use('office', 2, -13)
  await go(3.35, -13)
  assert(await page.evaluate(() => qa.p.taken.includes('fright-1')))
  await shot('fright')
  await go(6, -13)
  await use('drawer', 6, -15)
  await check('dialog', 2)
  await click('Put away')
  await press('Tab')
  await check('bag')
  await press('Tab')
  await press('p')
  await check('pause')
  await click('Save game')
  await open()
  await click('Continue')
  await check('play', 2)
  record('Save / reload passed')
  await go(-0.8, -13)
  await use('ward', -2, -13)
  await go(-6, -13)
  await check('clip')
  await step(120)
  await shot('iris')
  await press('Escape')
  await go(-6, -13)
  await go(-6, -14)
  await use('chart', -6, -15)
  await click('Put away')
  await go(-5, -13)
  await go(0, -13)
  await go(0, -3)
  await go(-2, -3)
  await use('radio', -2, -4)
  await tune(915)
  await check('tune', 3)
  await shot('tuner')
  await tune(916)
  await check('clip', 4)
  await step(188)
  await shot('surveillance')
  await press('Escape')
  await go(0, -3)
  await go(0, -14, true)
  await aim(0, -23)
  await step(1800)
  await check('dead')
  record('Pursuit, damage and death passed')
  await click('Retry checkpoint')
  await check('play', 4)
  await go(0, -3)
  await go(0, -6, true)
  await go(4, -6, true)
  await use('locker4_-7.35', 4, -7)
  await step(540)
  await check('play', 4)
  assert.equal((await state())[4], 100)
  await shot('hiding')
  record('Nine seconds concealed after waking the doctor, full health')
  await press('e')
  await press('p')
  await click('Load checkpoint')
  await go(0, -3)
  await go(0, -13, true)
  await aim(7, -13)
  await press('q')
  await go(0, -23, true)
  await go(-4, -23, true)
  await go(-4, -25.55, true)
  await go(-6, -25.55, true)
  await use('fuse', -6, -26.1)
  await go(-4, -25.45, true)
  await go(-4, -23, true)
  await go(0, -23, true)
  await go(0, -26.35, true)
  await aim(0, -28)
  await step(1)
  await shot('lift')
  await use('lift', 0, -28)
  await check('clip', 5)
  await press('Escape')
  async function navigate() {
    const r = await page.evaluate(() => {
      const p = qa.p,
        path = qa.path(),
        b = qa.target()
      const dist = (o) => Math.hypot(p.x - o.x, p.z - o.z)
      const aim = (o) => (p.yaw = Math.atan2(p.x - o.x, p.z - o.z))
      function key(code, d) {
        document.dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { code }))
      }
      key('ShiftLeft', 1)
      key('KeyW', 1)
      for (const point of path) {
        if (qa.mode !== 'play' || dist(b) < 1.42) break
        let j = 0
        while (dist(point) > 0.073 && j++ < 180 && qa.mode === 'play') {
          aim(point)
          qa.step(1)
          if (p.hp <= 66 && p.med) {
            key('KeyH', 1)
            key('KeyH', 0)
          }
        }
        if (j >= 180) return ['blocked', point, p.x, p.z, b]
      }
      key('KeyW', 0)
      key('ShiftLeft', 0)
      aim(b)
      qa.step(1)
      return [qa.mode, b.id, qa.near(), dist(b), p.hp]
    })
    assert(
      (r[0] === 'play' && r[1] === r[2]) || (r[0] === 'clip' && r[1] === 'end'),
      'Navigate failed ' + JSON.stringify(r) + ' ' + (await state()),
    )
    return r[1]
  }
  async function next() {
    const id = await navigate()
    if ((await state())[0] === 'play') await press('e')
    record('Reached', id, ...(await state()).slice(0, 6))
  }
  const code = { 6: '417', 15: '382', 22: '061' },
    frequency = { 9: 619, 14: 734, 25: 883 }
  for (let n = 5; n < 29; n++) {
    await check('play', n)
    await step(1)
    assert.equal(
      await page.evaluate(() => qa.spirits.length + Number(qa.h.state !== 'dormant')),
      n >= 27 ? 4 : 1,
    )
    if ([7, 8, 10].includes(n)) {
      await next()
      await check('clip', n)
      await step(165)
      await shot('transfer-' + n)
      await press('Escape')
    }
    if ([5, 7, 10, 20].includes(n)) {
      await step(2)
      await shot({ 5: 'radiology', 7: 'archives', 10: 'forest', 20: 'graveyard' }[n])
    }
    if ([10, 20].includes(n)) {
      await press('p')
      await click('Main menu')
      await click('Chapters')
      assert.equal(await page.locator('#panel button:disabled').count(), n === 10 ? 1 : 0)
      await click('Back')
      await click('Continue')
      await check('play', n)
      record('Validated chapter unlock', 1 + n / 10)
    }
    if ([5, 16, 24].includes(n) && (await page.evaluate(() => qa.p.light))) await press('f')
    if ([11, 21].includes(n)) {
      const id = await navigate()
      await press('c')
      await press('e')
      record('Crouched interaction', id, ...(await state()).slice(0, 6))
    } else await next()
    if ([11, 21].includes(n)) await press('c')
    if (code[n]) {
      await check('pin')
      await page.fill('#pin', '999')
      await click('Unlock')
      await check('pin', n)
      await page.fill('#pin', code[n])
      await click('Unlock')
    }
    if (n === 9) {
      await tune(916)
      await check('tune', 9)
      assert.match(await page.locator('#hint').innerText(), /61\.9/)
    }
    if (frequency[n]) await tune(frequency[n])
    if (n === 9) assert(await page.evaluate(() => qa.p.open.includes('escape')))
    if ([7, 8, 19].includes(n)) {
      await check('clip', n + 1)
      await step(120)
      await shot('scene-' + n)
      await press('Escape')
    }
    if ([5, 16, 24].includes(n) && !(await page.evaluate(() => qa.p.light))) await press('f')
    await check('play', n + 1)
    if (n === 13 || n === 25) {
      await step(2)
      await shot('pursuit-' + n)
    }
  }
  for (const action of ['Erase the reel', 'Broadcast the evidence']) {
    if (action.startsWith('Broadcast')) {
      await open()
      await click('Continue')
    }
    await check('play', 29)
    await next()
    await check('choice')
    await click(action)
    await check('clip')
    await step(240)
    await shot('ending')
    await step(260)
    await check('ending')
    assert.equal(await page.locator('.victory').innerText(), 'You successfully cleared the game!')
    assert.match(await page.locator('#panel small').textContent(), /30\/30 STAGES/)
    await shot(action.startsWith('Erase') ? 'dead-air' : 'on-the-air')
    record('Ending', action, await page.locator('h2').textContent())
    await click('Main menu')
  }
  assert.deepEqual(errors, [])
  await click('Chapters')
  await page.locator('#panel button').nth(1).click()
  await check('clip', 10)
  await press('Escape')
  await check('play', 10)
  record('Forest chapter replay passed')
  record('Chrome', browser.version(), ' • No page or console errors')
  fs.writeFileSync('game/tests/results.txt', log.join('\n') + '\n')
} finally {
  await browser?.close()
  server.close()
}
