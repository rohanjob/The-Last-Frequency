import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
const mime = {
  '.glb': 'model/gltf-binary',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.wav': 'audio/wav',
}
export function serve(port = 4173) {
  const server = createServer(async (req, res) => {
    let url = req.url.split('?')[0]
    if (url === '/') url = '/index.html'
    if (!/^\/(assets\/)?[\w.-]+$/.test(url) || url.includes('..')) return res.writeHead(404).end()
    try {
      const data = await readFile(new URL('./dist' + url, import.meta.url))
      res.writeHead(200, {
        'Content-Type': mime[extname(url)] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
      })
      res.end(data)
    } catch {
      res.writeHead(404).end()
    }
  })
  return server.listen(port, '127.0.0.1')
}
if (process.argv.includes('--play'))
  serve().on('listening', () => console.log('The Last Frequency   http://127.0.0.1:4173/'))
