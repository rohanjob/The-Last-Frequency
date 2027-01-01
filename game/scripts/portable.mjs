// Adapted from the supplied One kit. Vite has already resolved all JS imports.
import fs from 'node:fs'
import path from 'node:path'

const dist = 'game/dist'
const type = {
  '.glb': 'model/gltf-binary',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2',
  '.fbx': 'application/octet-stream',
  '.bin': 'application/octet-stream',
}
const read = (name) => fs.readFileSync(path.join(dist, name))
const url = (name) => 'data:' + type[path.extname(name)] + ';base64,' + read(name).toString('base64')
const files = {}
for (const name of fs.readdirSync(dist)) {
  if (type[path.extname(name)] && !['storm.png', 'wear.webp'].includes(name))
    files['/' + name] = url(name)
}
const html = read('index.html')
  .toString()
  .replace('<html lang="en">', '<html lang="en" data-portable>')
  .replace(/<link rel="stylesheet" crossorigin href="([^"]+)">/, (_, name) => {
    const css = read(name)
      .toString()
      .replace(/url\(([^)]+)\)/g, (_, asset) => 'url(' + url(asset) + ')')
    return '<style>' + css + '</style>'
  })
  .replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/, (_, name) => {
    const js = read(name)
      .toString()
      .replace(/<\/script/gi, '<\\/script')
    return (
      '<script>globalThis.frequencyFiles=' +
      JSON.stringify(files) +
      '</script><script type="module">' +
      js +
      '</script>'
    )
  })
if (!html.includes('globalThis.frequencyFiles=') || !html.includes('<style>'))
  throw Error('Unexpected Vite output')
const licenses = fs
  .readdirSync('game/licenses')
  .map((name) => fs.readFileSync('game/licenses/' + name, 'utf8'))
  .join('\n')
fs.writeFileSync(
  'The-Last-Frequency-realistic.html',
  html + '\n<!--\n' + licenses.replace(/--+/g, '-') + '\n-->',
)
fs.writeFileSync(
  'game/portable.js',
  "location.replace(new URL('../The-Last-Frequency-realistic.html', document.currentScript.src).href)\n",
)
