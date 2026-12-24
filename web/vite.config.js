import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { createRequire } from 'node:module'
import { readFileSync, createReadStream } from 'node:fs'
import { fileURLToPath } from 'node:url'

// Pyodide resolves its companion files by name. Keep them together in both
// dev and dist, outside Vite's module transforms and hashed assets.
const require = createRequire(import.meta.url)
const pythonAssets = new Map([
  ['pyodide.mjs', 'text/javascript'],
  ['pyodide.asm.mjs', 'text/javascript'],
  ['pyodide.asm.wasm', 'application/wasm'],
  ['pyodide-lock.json', 'application/json'],
  ['stdlib.data', 'application/octet-stream'],
])
const file = name => require.resolve('pyodide/' + (name === 'stdlib.data' ? 'python_stdlib.zip' : name))
const localPython = {
  name: 'local-python',
  configureServer(server) {
    server.middlewares.use('/python', (req, res, next) => {
      const name = req.url.slice(1).split('?')[0]
      const type = pythonAssets.get(name)
      if (!type) return next()
      res.setHeader('Content-Type', type)
      createReadStream(file(name)).on('error', next).pipe(res)
    })
  },
  generateBundle() {
    for (const name of pythonAssets.keys()) {
      this.emitFile({ type: 'asset', fileName: 'python/' + name, source: readFileSync(file(name)) })
    }
  },
}

export default defineConfig({
  plugins: [react(), localPython],
  base: './',
  server: {
    fs: {
      allow: ['.', '../volumes', '../plan'].map(dir => fileURLToPath(new URL(dir + '/', import.meta.url))),
    },
  },
})
