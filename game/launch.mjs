import { serve } from './serve.mjs'
import { spawn } from 'node:child_process'
import { access } from 'node:fs/promises'

const url = 'http://127.0.0.1:4173/'
await access(new URL('./dist/index.html', import.meta.url))
function launch() {
  console.log('THE LAST FREQUENCY\n' + url + '\nKeep this window open while playing. Press Ctrl+C to stop.')
  if (process.platform === 'win32' && !process.argv.includes('--no-browser')) {
    const child = spawn('explorer.exe', [url], { windowsHide: true, stdio: 'ignore' })
    child.on('error', () => console.log('Open the address above in Chrome.'))
  }
}
serve().on('listening', launch).on('error', async (error) => {
  if (error.code === 'EADDRINUSE') {
    const reply = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(2500) })
    if ((await reply.text()).includes('<title>The Last Frequency</title>')) {
      launch()
      return
    }
  }
  console.error('Could not start the local game server.', error.message)
  process.exitCode = 1
})
