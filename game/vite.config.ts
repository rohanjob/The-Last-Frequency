import { existsSync, readdirSync } from 'node:fs'
import { defineConfig } from 'vite'

// A fresh checkout always runs without the optional local character pack.
const names = [
  'iris.fbx',
  ...Array.from({ length: 5 }, (_, i) => 'vale' + i + '.bin'),
  ...['Body', 'Dress', 'Eyes', 'Face', 'Hair', 'Lashes', 'Shoes', 'Teeth'].map((n) => n + '.webp'),
]
export default defineConfig({
  define: {
    'import.meta.env.SCENERY': JSON.stringify(
      readdirSync(new URL('./public/', import.meta.url)).filter((name) => name.endsWith('.glb')),
    ),
    'import.meta.env.LOCAL_CAST': JSON.stringify(
      names.every((name) => existsSync(new URL('./public/' + name, import.meta.url))),
    ),
  },
})
