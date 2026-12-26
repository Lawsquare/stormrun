import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { watch } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildSite } from './build.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.join(root, 'dist')
const port = Number(process.env.PORT || 8787)
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8',
}

await buildSite({ minify: false })

let timer
for (const dir of ['src', 'public']) {
  watch(path.join(root, dir), { recursive: true }, (_event, file) => {
    if (!file || file.endsWith('~')) return
    clearTimeout(timer)
    timer = setTimeout(() => buildSite({ minify: false }).catch((err) => console.error(err)), 80)
  })
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://localhost:${port}`)
    let rel = decodeURIComponent(url.pathname)
    if (rel === '/') rel = '/index.html'
    const file = path.join(dist, path.normalize(rel))
    if (!file.startsWith(dist)) throw new Error('Bad path')
    const body = await readFile(file)
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' })
    res.end(body)
  } catch {
    res.writeHead(404).end('Not found')
  }
}).listen(port, () => console.log(`Dev server: http://localhost:${port}`))
