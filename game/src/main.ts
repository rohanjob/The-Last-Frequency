import { doctorActive } from './game'
import './style.css'
import { Drama } from './drama'
import {
  fresh,
  nearest,
  move,
  area,
  Hunter,
  range,
  items,
  goal,
  needsLift,
  objective,
  route,
  blocked,
  clear,
  type State,
  type Point,
} from './game'
import { build } from './render'
import { zones, zone, missions, tier, hint, stations } from './chapters'
import { spawn, haunt, map } from './spirits'
import { Soundscape } from './sound'
import { InfinityRun } from './infinity'
import { districts } from './wilderness'

let endless: InfinityRun | undefined

const el = (id: string) => document.getElementById(id)!
const show = (id: string, on: boolean) => (el(id).hidden = !on)
const set = (id: string, value: string) => {
  if (el(id).innerHTML !== value) el(id).innerHTML = value
}
const saveKey = 'halden.campaign.2'
let scare = 0,
  scareKind = 0
let spirits = spawn(fresh())
const settings = {
  quality: 1,
  level: 9,
  volume: 0.65,
  music: 0.62,
  speech: 0.94,
  sensitivity: 1,
  bob: true,
  ...JSON.parse(localStorage.getItem('halden.options') || '{}'),
}
let p = fresh(),
  h = new Hunter(),
  mode = 'menu',
  held = new Set<string>(),
  time = 0,
  stepTime = 0,
  injury = 0
let textTime = 0,
  clip = '',
  cutTime = 0,
  dial = 875,
  locked = false
const audio = new Soundscape()
const drama = new Drama(audio)
let second = false
const cue = (kind: string, place?: Point) => audio.play(kind, p, place)
const say = (text: string, duration = 4) => {
  el('message').textContent = text
  textTime = duration
}
const views: Record<string, [number, string, string]> = {
  intro: [
    9,
    'HALDEN NEUROLOGICAL INSTITUTE   /   00:17',
    'For nineteen years I kept the radio beside my bed.|Tonight my sister answered. “Come back. He’s still listening.”',
  ],
  girl: [
    5,
    'WARD A   /   BED 06',
    '“You promised you’d come for me.”|“Find my chart. Remember our station.”',
  ],
  tape: [
    5,
    '● REC   /   CAM 03   /   11.08.1997',
    'VALE  /  The sedative is working. Her signal can carry us all.|IRIS  /  Then why can I still hear them screaming?',
  ],
  doctor: [
    5,
    'THEATRE   /   LIVE FEED',
    'That scrape. It came from the operating theatre.|Keep quiet. Break his line of sight or find a locker.',
  ],
  lift: [4, 'SERVICE LIFT', 'The doors open. Something followed me.'],
  forest: [
    6,
    '02   /   BLACKPINE FOREST',
    'The signal carried on past the hospital fence.|“Find the lantern. Follow the missing names.”',
  ],
  graves: [
    6,
    '03   /   HOLLOW ACRE',
    'The headstones were all cut the same night.|“Listen. They’re saying our names.”',
  ],
  lab: [
    6,
    'NEURAL ARRAY   /   SUBJECT 06',
    'The staff never left. Vale recorded their minds over hers.|“Reverse the digits of our station. Please let me go.”',
  ],
  end: [8, 'HOLLOW ACRE   /   03:46', ''],
}
const art = el('rain') as HTMLCanvasElement,
  ctx = art.getContext('2d')!,
  wave = (el('wave') as HTMLCanvasElement).getContext('2d')!
function titleFX(t: number) {
  if (art.width !== innerWidth || art.height !== innerHeight) {
    art.width = innerWidth
    art.height = innerHeight
  }
  ctx.clearRect(0, 0, art.width, art.height)
  ctx.beginPath()
  for (let i = 0; i < 550; i++) {
    const y = ((i * 119.17 + t * (350 + (i % 320))) % (art.height + 80)) - 30,
      x = ((i * 879.33) % (art.width + 220)) - y * 0.2
    ctx.moveTo(x, y)
    ctx.lineTo(x - 3, y + 15)
  }
  ctx.strokeStyle = '#d1eaff1c'
  ctx.stroke()
  wave.clearRect(0, 0, 290, 50)
  wave.fillStyle = '#fe514a'
  for (let i = 0; i < 96; i++) {
    const a =
      1 +
      Math.abs(Math.sin(i * 62.4 + t * 4) * Math.cos(i * 0.21 - t * 2)) *
        23 *
        Math.sin((i / 96) * Math.PI) ** 2
    wave.fillRect(3 * i, 25 - a, 2, 2 * a)
  }
}
let engine: Awaited<ReturnType<typeof build>>
function menu() {
  if (endless) {
    endless.save()
    endless.dispose()
    endless = undefined
    audio.exploring = false
    p = fresh()
    h = new Hunter()
    spirits = spawn(p)
  }
  drama.stop()
  mode = 'menu'
  held.clear()
  document.exitPointerLock?.()
  show('shade', false)
  show('hud', false)
  show('film', false)
  show('cover', true)
  say('')
  el('injury').style.opacity = '0'
  ;(el('continue') as HTMLButtonElement).disabled = !localStorage.getItem(saveKey)
}
function capture() {
  if (!document.pointerLockElement)
    el('world')
      .requestPointerLock?.()
      ?.catch(() => {})
}
function play() {
  drama.stop()
  mode = 'play'
  held.clear()
  show('cover', false)
  show('shade', false)
  show('film', false)
  show('hud', true)
}
function cut(name: string) {
  mode = 'clip'
  clip = name
  second = false
  void drama.speak((clip === 'end' ? p.choice : clip) + '0')
  cutTime = 0
  held.clear()
  show('film', true)
  show('hud', false)
  show('shade', false)
  show('cover', false)
  say('')
  el('film').className = ['tape', 'doctor'].includes(name) ? 'tape' : ''
  el('camera').textContent = views[name][1]
  if (name === 'girl' || name === 'lab') cue('cry', { x: name === 'lab' ? 40 : -6, z: -16 })
  else if (name === 'intro') cue('thunder')
  else cue('static')
}
function finishClip() {
  if (clip === 'end') {
    localStorage.setItem(saveKey + '.complete', p.choice)
    const freed = p.choice === 'release'
    panel(
      'CAMPAIGN COMPLETE • 30/30 STAGES',
      freed ? 'Dead air' : 'On the air',
      '<p class="victory">You successfully cleared the game!</p><p>' +
        (freed
          ? 'At dawn, nineteen families woke to silence. In my pocket the receiver was cold. For the first time, I could remember Iris laughing.'
          : 'The rescue team found the tapes. Every receiver in the valley now plays my sister’s voice. Between her words, the doctor breathes.') +
        '</p>',
      [['Main menu', menu]],
      'ending',
    )
    return
  }
  play()
  if (clip === 'intro') {
    say('I was twelve when they took Iris. Dad said the hospital burned. He lied.', 6)
    void drama.speak('prelude')
  }
  if (clip === 'forest' || clip === 'graves')
    say(
      'Gold ◆ Objective     Green ◆ Shelter     Red ● Vale     Blue ● Iris     Violet ● Shades',
      6,
    )
  if (clip === 'doctor') say('Q  Throw a noise lure     •     C  Crouch     •     E  Hide', 6)
  if (clip === 'lab') say('Reverse the digits of 91.6 MHz.', 7)
}
function save() {
  if (endless) {
    endless.save()
    return
  }
  localStorage.setItem(saveKey, JSON.stringify(p))
}
function enterInfinity() {
  audio.start()
  h = new Hunter()
  const load = InfinityRun.saved()
  endless = new InfinityRun(engine.wilderness(), h, load, cue, say)
  audio.exploring = true
  p = endless.p
  spirits = [endless.ghost]
  scare = injury = cutTime = lure = stepTime = 0
  audio.whisper = p.time + 14
  resume()
  say(
    load
      ? 'Journey restored • Tab for your field map'
      : 'E • car on your left, bike on your right. Green signals are survivors.',
    5,
  )
}
function atlas() {
  if (!endless) return
  const run = endless
  panel(
    'INFINITY   /   ' +
      Math.abs(Math.round(p.x)) +
      (p.x < 0 ? ' W   ' : ' E   ') +
      Math.abs(Math.round(p.z)) +
      (p.z > 0 ? ' S' : ' N'),
    'Field map',
    `<div class="chart-tools"><span>Click terrain to place a beacon</span><button id="magnify">Zoom in +</button></div>
    <canvas id="atlas" width="1080" height="540" aria-label="North-up relief map"></canvas>
    <div class="map-key">${['Doctor', 'Iris', 'Watcher', 'Survivor', 'Car', 'Bike', 'Beacon'].map((name, i) => '<span style="--ink:' + ['#ff424f', '#73ceff', '#ff86ac', '#53efaf', '#64f1ff', '#e495ff', '#ffcb56'][i] + '">' + name + '</span>').join('')}</div>`,
    [
      ...[...districts, 'Sports car', 'Mountain bike'].map((d, i): Choice => [
        d,
        () => {
          run.route(i)
          resume()
        },
      ]),
      [
        'Clear beacon',
        () => {
          run.route(-1)
          resume()
        },
      ],
      ['Back', resume],
    ],
    'bag',
  )
  run.atlas(el('atlas') as HTMLCanvasElement, resume)
}
addEventListener('pagehide', () => endless?.save())
function begin(load = false, chapter = -1) {
  audio.start()
  capture()
  p = load
    ? JSON.parse(localStorage.getItem(chapter > 0 ? saveKey + '.' + chapter : saveKey)!)
    : fresh()
  h.reset(p)
  if (p.stage === 10 && tier(p.x) === 4 && !p.open.includes('escape')) p.open.push('escape')
  scare = 0
  spirits = spawn(p)
  lure = 0
  audio.whisper = p.time + 14
  injury = 0
  stepTime = 0
  play()
  if (!load) {
    save()
    cut('intro')
  } else if (chapter > 0) {
    save()
    cut(chapter === 1 ? 'forest' : 'graves')
  } else say('Checkpoint restored')
}
function advance(stage: number) {
  p.stage = stage
  scare = 0
  if (stage === 4 || stage === 2 || stage === 27) spirits = spawn(p)
  save()
  cue('click')
  say('Stage cleared   /   Checkpoint saved', 1.6)
}
function travel(x: number, z: number, scene: string) {
  Object.assign(p, {
    x,
    z,
    yaw: 0,
    pitch: 0,
    hp: 100,
    stamina: 100,
    cells: p.cells + 1,
    med: Math.max(1, p.med),
    battery: Math.max(68, p.battery),
    light: true,
    crouch: false,
    hidden: '',
  })
  h.reset(p)
  scare = 0
  spirits = spawn(p)
  save()
  if (x >= 160) localStorage.setItem(saveKey + '.' + zone(p.stage), JSON.stringify(p))
  if (scene === 'lift') views.lift[1] = 'SERVICE LIFT   /   FLOOR 0' + tier(x)
  cut(scene)
}
function selectChapter() {
  const choices: Choice[] = zones.map((title, n) => [n + 1 + '   ' + title, () => begin(n > 0, n)])
  panel(
    'CAMPAIGN   /   30 STAGES',
    'Chapters',
    '<p>Ten stages per chapter. Starting a chapter replaces your current checkpoint. Unlocked chapters stay available.</p>',
    [...choices, ['Back', menu]],
    'home',
  )
  const buttons = el('panel').querySelectorAll('button')
  for (const n of [1, 2])
    if (!localStorage.getItem(saveKey + '.' + n)) {
      buttons[n].disabled = true
      buttons[n].textContent += '  /  Locked'
    }
  if (localStorage.getItem(saveKey + '.complete')) buttons[2].textContent += '  /  Cleared'
}
type Choice = [string, () => void]
function panel(tag: string, title: string, body: string, buttons: Choice[], type = 'dialog') {
  drama.stop()
  mode = type
  if (type === 'dead') void drama.speak('lost')
  if (type === 'ending') void drama.speak(p.choice === 'release' ? 'free' : 'trapped')
  held.clear()
  document.exitPointerLock?.()
  show('shade', true)
  show('hud', false)
  show('film', false)
  say('')
  el('panel').innerHTML = '<small>' + tag + '</small><h2>' + title + '</h2>' + body
  for (const [name, fn] of buttons) {
    const b = document.createElement('button')
    b.textContent = name
    b.onclick = () => {
      cue('click')
      fn()
    }
    el('panel').append(b)
  }
}
function resume() {
  play()
  capture()
}
function pause() {
  if (endless) {
    endless.save()
    panel(
      endless.location,
      'Journey paused',
      '<p>Saved separately from the campaign. ' +
        endless.joined.length +
        ' survivors found • ' +
        endless.catches +
        ' encounters.<br>Return through Infinity Mode to continue.</p>',
      [
        ['Resume', resume],
        ['Field map', atlas],
        ['Settings', () => options(false)],
        ['Controls', () => controls(false)],
        ['Main menu', menu],
      ],
      'pause',
    )
    return
  }
  panel(
    zones[zone(p.stage)] + '   /   ' + area(p),
    'Paused',
    '<p>' + goal(p) + '</p>',
    [
      ['Resume', resume],
      [
        'Save game',
        () => {
          save()
          resume()
          say('Game saved')
        },
      ],
      ['Load checkpoint', () => begin(true)],
      ['Settings', () => options(false)],
      ['Controls', () => controls(false)],
      ['Main menu', menu],
    ],
    'pause',
  )
}
function controls(home: boolean) {
  panel(
    'FIELD GUIDE',
    'Controls',
    Object.entries({
      'W A S D': 'Move',
      'Mouse / arrows': 'Look',
      'Shift / C': 'Sprint / crouch',
      E: endless
        ? 'Recruit • door • supplies • enter or exit vehicle'
        : 'Use • hide • leave locker',
      'F / B': 'Flashlight / battery',
      'H / Q': 'Treat wounds / throw lure',
      Tab: endless ? 'Field map & beacons' : 'Inventory & clues',
      'Esc / P': 'Pause',
      Space: endless ? 'Brake • W/S go or reverse • A/D steer' : 'Skip scene',
      '0 – 9': 'Graphics stages',
    })
      .map(([a, b]) => '<div class="row"><b>' + a + '</b>' + b + '</div>')
      .join(''),
    [['Back', home ? menu : pause]],
    home ? 'home' : 'sub',
  )
}
function options(home: boolean) {
  panel(
    'SYSTEM',
    'Settings',
    '<label>Rendering<select id="quality"><option>Performance</option><option>Balanced</option><option>High</option></select></label>' +
      ['level', 'volume', 'sensitivity', 'music', 'speech']
        .map(
          (k, i) =>
            '<label>' +
            ['Visual stage', 'Master volume', 'Mouse sensitivity', 'Music', 'Voices'][i] +
            '<input id="' +
            k +
            '" type="range" min="' +
            [0, 0, 0.2, 0, 0][i] +
            '" max="' +
            [9, 1, 2.5, 1, 1][i] +
            '" step="' +
            [1, 0.05, 0.1, 0.05, 0.05][i] +
            '" value="' +
            settings[k] +
            '"></label>',
        )
        .join('') +
      '<label>Camera sway<input type="checkbox" id="bob" ' +
      (settings.bob ? 'checked' : '') +
      '></label>',
    [['Back', home ? menu : pause]],
    home ? 'home' : 'sub',
  )
  ;(el('quality') as HTMLSelectElement).selectedIndex = settings.quality
  for (const key of Object.keys(settings)) {
    const field = el(key) as HTMLInputElement
    if (!field) continue
    field.oninput = () => {
      settings[key] =
        key === 'quality'
          ? (field as unknown as HTMLSelectElement).selectedIndex
          : key === 'bob'
            ? field.checked
            : Number(field.value)
      localStorage.setItem('halden.options', JSON.stringify(settings))
      engine?.resize()
    }
  }
}
function inventory() {
  panel(
    area(p),
    'Field notes',
    '<p>' +
      goal(p) +
      '<br>' +
      hint(p.stage) +
      '</p>First aid × ' +
      p.med +
      ' &nbsp; Batteries × ' +
      p.cells +
      '<p>' +
      (p.stage >= 2 ? 'Brass ward key<br>' : '') +
      (p.stage === 5 && p.x < 20 ? 'Service lift fuse<br>' : '') +
      (p.stage === 9
        ? 'Return channel • 61.9 MHz<br>'
        : p.stage >= 3
          ? 'Iris’s station • 91.6 MHz<br>'
          : '') +
      '</p><p><b style="color:#ffcc62">◆ Objective</b>　<b style="color:#71f595">◆ Hideout</b><br><b style="color:#ff554d">● Doctor</b>　<b style="color:#79dfff">● Iris</b>　<b style="color:#e294ff">● Shades</b></p><p>Iris drains the torch. One shade hunts light, the other movement. Crouch in darkness, use Q to divert the doctor, and hide with E. Dots on the rim indicate direction.</p>',
    [['Return', resume]],
    'bag',
  )
}
function note(title: string, text: string) {
  panel('ARCHIVE   /   1997', title, '<p>' + text + '</p>', [['Put away', resume]])
  void drama.speak(title.includes('key') ? 'key' : title.includes('Iris') ? 'chart' : 'log')
}
function tune(core: boolean) {
  const target = stations[p.stage]
  dial = core ? 650 : p.stage >= 10 ? 800 : 875
  panel(
    'HALDEN   /   FM–06',
    core ? 'Return channel' : p.stage >= 10 ? 'Field receiver' : 'Ward receiver',
    '<div id="dial"><div id="mhz"></div><input type="range" id="slider" min="550" max="1080" step="1" value="' +
      dial +
      '"></div><p id="hint">' +
      hint(p.stage) +
      '<br>Use ← → for fine tuning.</p>',
    [
      [
        'Lock signal',
        () => {
          if (dial !== target) {
            el('hint').textContent = core
              ? 'Static. Reverse 9–1–6 to 6–1–9. Tune to 61.9 MHz and select Lock signal.'
              : 'Static. Adjust the dial and try again.'
            cue('static')
            return
          }
          if (core) {
            p.open.push('escape')
            p.stamina = 100
            h.grace = 0
            resume()
            advance(10)
            say('Spillway open • Run north through the doors to the forest!', 6)
            cue('alarm')
          } else if (p.stage >= 10) {
            completeMission()
          } else {
            resume()
            p.open.push('surgery', 'link')
            advance(4)
            h.reset(p)
            cut('doctor')
          }
        },
      ],
      ['Step away', resume],
    ],
    'tune',
  )
  const slider = el('slider') as HTMLInputElement
  const update = () => {
    dial = Number(slider.value)
    set('mhz', (dial / 10).toFixed(1) + ' MHz')
    cue(dial === target ? 'click' : 'static')
  }
  slider.oninput = update
  slider.focus()
  update()
}
function completeMission() {
  const s = p.stage,
    m = missions[s]
  if (s !== 29) p.taken.push('m' + s)
  if (s === 29) {
    panel(
      'SUBJECT 06   /   STAGE 10 OF 10',
      'One last signal',
      '<p>Wipe the reel to free Iris and erase the evidence, or send the recording to every radio in the valley.</p>',
      (['release', 'broadcast'] as const).map((c) => [
        c === 'release' ? 'Erase the reel' : 'Broadcast the evidence',
        () => {
          p.choice = c
          resume()
          ending()
        },
      ]),
      'choice',
    )
    return
  }
  resume()
  advance(s + 1)
  if (m.task === 'gate') {
    travel(200, -1.5, 'graves')
    return
  }
  if (m.task === 'tape') {
    cut('tape')
    return
  }
  if (m.task === 'switch') {
    cue('clang', m)
    if (doctorActive(p)) h.noise(m)
  }
  if (s === 10 || s === 17 || s === 27) {
    p.cells++
    p.med++
    save()
  }
  if (s === 16 || s === 23) cue('bell')
  say(m.story, 7)
  void drama.speak('m' + s)
}
function mission(s: number) {
  const m = missions[s]
  if ((m.task === 'dark' && p.light) || (m.task === 'crouch' && !p.crouch)) {
    say(hint(s))
    return
  }
  if (stations[s]) {
    tune(false)
    return
  }
  if (/^\d{3}$/.test(m.task)) {
    panel(
      'THREE DIGITS',
      m.label,
      '<p>' +
        hint(s) +
        '</p><input id="pin" aria-label="Combination" type="text" maxlength="3" inputmode="numeric" autocomplete="off" placeholder="– – –"><p id="attempt"></p>',
      [
        [
          'Unlock',
          () => {
            if ((el('pin') as HTMLInputElement).value === m.task) completeMission()
            else {
              set('attempt', 'Incorrect combination. Check your field notes.')
              cue('static')
            }
          },
        ],
        ['Back', resume],
      ],
      'pin',
    )
    el('pin').focus()
    return
  }
  completeMission()
}
function use() {
  if (p.hidden) {
    p.hidden = ''
    cue('door')
    return
  }
  const i = nearest(p)
  if (!i) return
  const id = i.id,
    s = p.stage
  if (i.kind === 'mission') {
    mission(s)
    return
  }
  if (i.kind === 'door') {
    if (
      (id === 'ward' && s < 2) ||
      ((id === 'surgery' || id === 'link') && s < 4) ||
      (id === 'seal' && s < 9) ||
      (id === 'escape' && s < 10)
    ) {
      say('Locked  /  ' + goal(p))
      cue('click')
      return
    }
    if (p.open.includes(id)) {
      const open = p.open.filter((x) => x !== id)
      if (
        blocked(p.x, p.z, 0.3, open) ||
        (h.state !== 'dormant' && blocked(h.x, h.z, 0.37, open) && range(h, i) < 2)
      )
        return
      p.open = open
    } else p.open.push(id)
    cue('door', i)
    if (doctorActive(p) && range(h, p) < 9) h.noise(p)
    if (id === 'entry' && !s) advance(1)
    return
  }
  if (i.kind === 'locker') {
    p.hidden = id
    void drama.speak('hiding')
    p.light = false
    p.yaw = Math.atan2(i.x - p.x, i.z - p.z)
    p.pitch = 0
    cue('door')
    return
  }
  if (['med', 'cell', 'drawer', 'fuse'].includes(i.kind)) {
    if (id === 'fuse' && s !== 4) return
    p.taken.push(id)
    cue('click')
    if (i.kind === 'med') {
      p.med++
      say('First aid  +1')
    }
    if (i.kind === 'cell') {
      p.cells++
      say('Battery  +1')
    }
    if (id === 'drawer') {
      advance(2)
      note(
        'A brass key',
        'WARD A • 06<br><br>“Iris keeps saying the radio is her brother’s. Vale wants her station copied onto the receiver at reception. Do not let him run the tape again.”',
      )
    }
    if (id === 'fuse') {
      advance(5)
      say('Lift fuse recovered. Get to the north lift.')
      h.noise(p)
    }
    return
  }
  switch (id) {
    case 'chart':
      if (s === 2) advance(3)
      note(
        'Iris Bell  /  06',
        '“We used to fall asleep listening to <b>91.6 MHz</b>. The night they turned on the machine, every bed in this ward began to sing.”<br><br>In the margin, in Iris’s handwriting — “Play it at reception.”',
      )
      break
    case 'log':
      note(
        'Final intake',
        '11 August 1997. Nineteen patients transferred to B2. No discharge orders. The last guard left a surveillance tape in Observation.',
      )
      break
    case 'monitor':
      cut('tape')
      break
    case 'radio':
      if (s === 3) tune(false)
      else say(s < 3 ? 'I need Iris’s station. Check her chart.' : 'Only static remains.')
      break
    case 'lift':
    case 'lift1':
    case 'lift2':
      if (!needsLift(p)) {
        say('Lift locked  /  ' + goal(p))
        break
      }
      travel([0, 80, 120, 40][tier(p.x)], -1.5, 'lift')
      break
    case 'power':
      if (s === 8) {
        p.open.push('seal')
        advance(9)
        cut('lab')
      } else say('Power restored')
      break
    case 'core':
      if (s === 9) tune(true)
      else say('Signal sent. Run!')
      break
    case 'end':
      if (s === 10) travel(160, -1.5, 'forest')
  }
}
function ending() {
  views.end[2] =
    p.choice === 'release'
      ? 'I heard the last breath leave the building.|“You can turn the radio off now.”'
      : 'The relay sent her voice across the valley.|From the trees, a thousand radios answered.'
  cut('end')
}
let lure = 0
function key(e: KeyboardEvent) {
  const k = e.code
  if (k === 'Tab' && ['play', 'bag'].includes(mode)) e.preventDefault()
  if (e.repeat) return
  if (mode === 'clip') {
    e.preventDefault()
    if (k === 'Space' || k === 'Escape') finishClip()
    return
  }
  if (mode !== 'play') {
    if (k === 'Escape' || k === 'KeyP' || (k === 'Tab' && mode === 'bag')) {
      if (mode === 'home') menu()
      else if (mode === 'sub') pause()
      else if (['pause', 'bag', 'dialog', 'tune', 'choice', 'pin'].includes(mode)) resume()
    }
    return
  }
  held.add(k)
  if (k === 'Escape' || k === 'KeyP') pause()
  else if (k === 'Tab') endless ? atlas() : inventory()
  else if (k === 'KeyE') endless ? endless.use() : use()
  else if (k === 'KeyC' && !endless?.ride) p.crouch = !p.crouch
  else if (k === 'KeyF' && !p.hidden) {
    p.light = !p.light && p.battery > 0
    cue('click')
  } else if (k === 'KeyB' && p.cells && p.battery < 100) {
    p.cells--
    p.battery = 100
    p.light = !p.hidden
    cue('click')
    say('Fresh battery')
  } else if (k === 'KeyH' && p.med && p.hp < 100) {
    p.med--
    p.hp = Math.min(100, p.hp + 65)
    cue('click')
    say('Wounds treated')
  } else if (k === 'KeyQ' && lure <= 0 && !p.hidden) {
    if (endless) {
      endless.distract()
      lure = 9
      return
    }
    const point = { x: p.x, z: p.z }
    for (let i = 0; i < 42; i++)
      move(point, -Math.sin(p.yaw) * 0.22, -Math.cos(p.yaw) * 0.22, p.open, 0.1)
    cue('clang', point)
    if (doctorActive(p) && range(point, h) < 19) h.noise(point, 7)
    lure = 6
    say('Glass shatters in the distance.', 1.5)
  } else if (k.startsWith('Digit')) {
    settings.level = +k.slice(-1)
    say('Visual stage 0' + settings.level, 1)
  }
}
document.addEventListener('keydown', key)
document.addEventListener('keyup', (e) => held.delete(e.code))
document.addEventListener('pointerlockchange', () => {
  const was = locked
  locked = !!document.pointerLockElement
  if (was && !locked && mode === 'play') pause()
})
addEventListener('blur', () => {
  held.clear()
  if (mode === 'play') pause()
})
el('world').onclick = () => {
  if (mode === 'play') capture()
}
document.addEventListener('mousemove', (e) => {
  if (mode === 'play' && (locked || e.buttons === 1)) {
    if (!endless?.ride) p.yaw -= e.movementX * 0.002 * settings.sensitivity
    p.pitch = Math.max(-1.4, Math.min(1.4, p.pitch - e.movementY * 0.002 * settings.sensitivity))
  }
})
el('start').onclick = () => begin()
el('infinity').onclick = enterInfinity
el('continue').onclick = () => begin(true)
el('chapters').onclick = selectChapter
el('settings').onclick = () => options(true)
el('controls').onclick = () => controls(true)
function tick(dt: number) {
  if (mode === 'clip') {
    const half = views[clip][0] / 2
    if (!qa && drama.busy && cutTime + dt >= (second || clip === 'lift' ? half * 2 : half)) return
    cutTime += dt
    if (!second && cutTime > half && clip !== 'lift') {
      second = true
      void drama.speak((clip === 'end' ? p.choice : clip) + '1')
    }
    const [, tag, story] = views[clip]
    el('line').textContent = story.split('|')[cutTime > views[clip][0] / 2 ? 1 : 0] || story
    if (cutTime > views[clip][0]) finishClip()
    return
  }
  if (mode !== 'play') return
  const down = (k: string) => Number(held.has(k))
  p.time += dt
  time += dt
  textTime -= dt
  lure -= dt
  injury = Math.max(0, injury - dt)
  if (textTime <= 0) el('message').textContent = ''
  if (!endless?.ride) p.yaw += (down('ArrowLeft') - down('ArrowRight')) * dt * 2.2
  p.pitch = Math.max(
    -1.4,
    Math.min(1.4, p.pitch + (down('ArrowUp') - down('ArrowDown')) * dt * 1.2),
  )
  const f = down('KeyW') - down('KeyS'),
    r = down('KeyD') - down('KeyA'),
    walk = !!(f || r) && !p.hidden
  const run = !endless?.ride && walk && !!down('ShiftLeft') && !p.crouch && p.stamina > 0
  const speed = endless
    ? run
      ? 6.1
      : p.crouch
        ? 1.5
        : 3.2
    : (run ? 4.8 : p.crouch ? 1.26 : 2.54) * (area(p) === 'Flooded basement' ? 0.85 : 1)
  p.stamina = Math.max(0, Math.min(100, p.stamina + dt * (run ? -7.5 : 9)))
  if (endless?.ride)
    endless.drive(dt, f, r + down('ArrowRight') - down('ArrowLeft'), !!down('Space'))
  else if (walk) {
    const a = p.yaw - Math.atan2(r, f)
    if (!endless) move(p, (-Math.sin(a) * dt * speed) / 2, (-Math.cos(a) * dt * speed) / 2, p.open)
    p.steps += dt * speed * 4
    stepTime -= dt
    if (stepTime <= 0) {
      cue(
        endless
          ? endless.flooded
            ? 'splash'
            : 'step'
          : area(p) === 'Flooded basement'
            ? 'splash'
            : 'step',
      )
      stepTime = run ? 0.29 : p.crouch ? 0.68 : 0.47
    }
  }
  if (endless) {
    const hit = endless.tick(dt, p.yaw - Math.atan2(r, f), speed, walk, run)
    audio.sheltered = endless.indoor
    scare = Math.max(0, scare - dt)
    if (hit >= 0) {
      scare = 0.74
      scareKind = hit
      injury = 0.83
    }
    return
  }
  if (h.state === 'chase' && range(p, h) < 1.08 && !p.hidden) injury = Math.max(injury, 0.46)
  if (p.light) {
    p.battery = Math.max(0, p.battery - dt * 0.33)
    if (!p.battery) {
      p.light = false
      say('Battery empty. Press B to replace.')
    }
  }
  if (p.stage === 2 && p.x < -2.5 && area(p) === 'Ward A' && !p.taken.includes('seen')) {
    p.taken.push('seen')
    cut('girl')
    return
  }
  if (p.stage === 10 && p.x < 60 && p.z < -31) {
    travel(160, -1.5, 'forest')
    return
  }

  if (Math.floor(p.time / 18) !== Math.floor((p.time - dt) / 18)) cue('thunder')
  const hp = p.hp
  h.tick(p, dt, run, walk, cue)
  haunt(spirits, p, dt, cue)
  scare = p.hidden ? 0 : Math.max(0, scare - dt)
  const key = 'fright-' + p.stage
  const trigger =
    (p.stage === 1 && p.x > 3 && p.z < -10) ||
    (p.stage === 5 && p.x > 60 && p.z < -5) ||
    (p.stage === 7 && p.x > 100 && p.z < -9) ||
    (p.stage === 9 && p.x < 60 && p.z < -7) ||
    ([11, 15, 19, 21, 25, 27, 29].includes(p.stage) && p.steps % 21 < 1.5)
  if (walk && trigger && !p.taken.includes(key)) {
    p.taken.push(key)
    scareKind = spirits[0]?.kind ?? 3
    scare = 0.74
    injury = 0.65
    cue(scareKind === 0 ? 'cry' : 'hit')
    cue('clang')
  }
  if (hp > p.hp) injury = 0.9
  if (!p.hp) {
    panel(
      'SIGNAL LOST',
      'He heard you',
      '<p>Close doors to break sight. Crouch with your light off. Use Q to draw him away.</p>',
      [
        [
          'Retry checkpoint',
          () => {
            begin(true)
            p.hp = Math.max(68, p.hp)
            p.stamina = 100
          },
        ],
        ['Main menu', menu],
      ],
      'dead',
    )
    return
  }
  const i = nearest(p)
  const chapter = p.stage === 10 && p.x < 60 ? 0 : zone(p.stage)
  const stage = chapter === 0 && p.stage === 10 ? 10 : (p.stage % 10) + 1
  set(
    'loc',
    '0' +
      (chapter + 1) +
      ' / ' +
      (chapter === 0 ? 'F' + tier(p.x) + ' • ' : '') +
      area(p) +
      '　 ' +
      String(stage).padStart(2, '0') +
      ' / 10',
  )
  set(
    'goal',
    goal(p) +
      (i?.kind === 'mission' && ['dark', 'crouch'].includes(missions[p.stage].task)
        ? ' • ' + hint(p.stage)
        : ''),
  )
  set(
    'action',
    p.hidden
      ? '<kbd>E</kbd> Leave locker'
      : i
        ? '<kbd>E</kbd> ' +
          (i.kind === 'door' ? (p.open.includes(i.id) ? 'Close ' : 'Open ') : '') +
          i.label
        : '',
  )
  set(
    'threat',
    p.hidden ? 'Concealed' : h.state === 'chase' ? '● Pursuit' : p.crouch ? 'Crouching' : '',
  )
  set(
    'stats',
    '✚ ' +
      p.hp +
      ' &nbsp; <span><i style="width:' +
      Math.round(p.stamina) +
      '%"></i></span> ' +
      (p.light ? '◉' : '○') +
      ' ' +
      Math.ceil(p.battery) +
      '% &nbsp; ' +
      (p.cells ? 'B × ' + p.cells : '') +
      ' &nbsp; H × ' +
      p.med,
  )
  set(
    'help',
    p.time < 14
      ? 'WASD Move　 Shift Run　 F Light　 E Interact　 Tab Notes　 Esc Pause'
      : !locked
        ? 'Click to look around'
        : '',
  )
  el('injury').style.opacity = String(injury + (100 - p.hp) / 320)
}
function draw() {
  if (!el('cover').hidden) {
    titleFX(performance.now() / 1000)
    return
  }
  if (!engine) return
  el('hud').classList.toggle('concealed', !!p.hidden)
  if (mode === 'play' && endless) {
    endless.radar()
    set('loc', endless.location)
    set('goal', endless.objective)
    set(
      'action',
      scare || (endless.ride && Math.abs(endless.ride.speed) > 1)
        ? ''
        : endless.action
          ? '<kbd>E</kbd> ' + endless.action
          : '',
    )
    const d = Math.min(range(h, p), range(endless.ghost, p))
    set('threat', d < 14 ? '● Signal   ' + Math.ceil(d) + ' m' : p.crouch ? 'Crouching' : '')
    set(
      'stats',
      '✚ ' +
        Math.ceil(p.hp) +
        '　' +
        (p.light ? '◉ ' : '○ ') +
        Math.ceil(p.battery) +
        '%　 B × ' +
        p.cells +
        '　 H × ' +
        p.med +
        '　 Party ' +
        (endless.joined.length + 1),
    )
    set(
      'help',
      endless.ride
        ? 'Space Brake　 E Exit when stopped　 Tab Map　 F Lights'
        : p.time < 20
          ? 'WASD Move　 E Interact　 Tab Map　 Q Lure　 F Light　 P Pause'
          : !locked
            ? 'Click to look around'
            : '',
    )
    el('injury').style.opacity = String(injury + (100 - p.hp) / 320)
  } else if (mode === 'play') map(p, h, spirits)
  engine.frame(
    p,
    h,
    mode === 'clip' ? clip : '',
    cutTime,
    spirits,
    injury,
    mode === 'play' ? scare : 0,
    scareKind,
    endless,
  )
}
let last = performance.now()
const qa = new URLSearchParams(location.search).has('qa')
function frame(now: number) {
  let dt = Math.min(0.12, (now - last) / 1000)
  last = now
  if (!qa) {
    if (mode === 'play') engine.adapt(dt)
    for (let t = dt; t > 0; t -= 1 / 60) tick(Math.min(t, 1 / 60))
    audio.update(p, h, settings.volume, mode, endless?.ride)
    drama.update(
      zone(p.stage),
      h.state === 'chase' && mode === 'play',
      mode,
      settings.music,
      settings.speech,
    )
    draw()
  }
  requestAnimationFrame(frame)
}
menu()
titleFX(0)
requestAnimationFrame(frame)
build(el('world') as HTMLCanvasElement, settings)
  .then((e) => {
    engine = e
    el('start').textContent = 'New game'
    ;(el('infinity') as HTMLButtonElement).disabled = false
    ;(el('start') as HTMLButtonElement).disabled = false
    if (qa)
      Object.assign(window, {
        qa: {
          get endless() {
            return endless
          },
          get p() {
            return p
          },
          get h() {
            return h
          },
          get spirits() {
            return spirits
          },
          get mode() {
            return mode
          },
          get clip() {
            return clip
          },
          settings,
          draw,
          engine,
          step: (n: number) => {
            for (let i = 0; i < n; i++) tick(1 / 60)
            audio.update(p, h, settings.volume, mode)
          },
          near: () => nearest(p)?.id,
          target: () => objective(p),
          path: () => route(p, objective(p), p.open, false),
        },
      })
  })
  .catch((err) => {
    console.error(err)
    el('start').textContent = 'Load failed • reload with WebGL 2 enabled'
  })
