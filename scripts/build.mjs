import { build } from 'esbuild'
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))
const [major, minor, patch] = pkg.version.split('.').map(Number)
const versionTag = `v${major}.${minor}${patch ? `.${patch}` : ''}`

function escapeInlineScript(code) {
  if (/<\/script/i.test(code)) throw new Error('Bundle contains </script> and cannot be inlined safely')
  return code
}

async function bundleGame({ minify }) {
  const result = await build({
    entryPoints: [path.join(root, 'src/game/main.js')],
    bundle: true,
    format: 'iife',
    target: ['es2020'],
    minify,
    write: false,
    legalComments: 'none',
    define: { __APP_VERSION__: JSON.stringify(versionTag) },
  })
  return result.outputFiles[0].text
}

async function buildStandaloneSfx() {
  const dir = path.join(root, 'public/sfx')
  const names = ['dive', 'submerged', 'surface', 'fire', 'zip', 'jump', 'grab', 'step']
  const entries = {}
  for (const name of names) {
    const file = path.join(dir, `${name}.wav`)
    entries[name] = (await readFile(file)).toString('base64')
  }
  return `<script>window.__SFX_B64__=${JSON.stringify(entries)}</script>`
}

export async function buildSite({ minify = true } = {}) {
  const [template, css, js] = await Promise.all([
    readFile(path.join(root, 'src/index.html'), 'utf8'),
    readFile(path.join(root, 'src/styles.css'), 'utf8'),
    bundleGame({ minify }),
  ])
  const bundle = escapeInlineScript(js)
  const page = template.replace('/*__APP_CSS__*/', () => css).replace('/*__APP_BUNDLE__*/', () => bundle)

  const dist = path.join(root, 'dist')
  await rm(dist, { recursive: true, force: true })
  await mkdir(dist, { recursive: true })
  await cp(path.join(root, 'public'), dist, { recursive: true })
  await cp(path.join(root, 'src/dashboard.html'), path.join(dist, 'dashboard.html'))
  await cp(path.join(root, 'src/advertise.html'), path.join(dist, 'advertise.html'))
  await writeFile(path.join(dist, 'index.html'), page)

  const sfx = await buildStandaloneSfx()
  const standalone = page.replace('<script>', `${sfx}<script>`)
  await writeFile(path.join(root, 'Redshift.html'), standalone)

  const bytes = Buffer.byteLength(page)
  console.log(`Built ${versionTag}: dist/index.html (${(bytes / 1024).toFixed(0)} KiB), Redshift.html`)
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const watch = process.argv.includes('--watch')
  await buildSite()
  if (watch) {
    const { watch: fsWatch } = await import('node:fs')
    let timer
    const rebuild = () => {
      clearTimeout(timer)
      timer = setTimeout(() => buildSite().catch((err) => console.error(err)), 80)
    }
    for (const dir of ['src', 'public']) {
      fsWatch(path.join(root, dir), { recursive: true }, (_event, file) => {
        if (file && !file.endsWith('~')) rebuild()
      })
    }
    console.log('Watching src/ and public/ for changes...')
  }
}
