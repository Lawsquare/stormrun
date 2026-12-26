import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildSite } from './build.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.png': 'image/png',
  '.wav': 'audio/wav',
}

if (!existsSync(path.join(root, 'dist/index.html'))) await buildSite()

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost')
    const rel = decodeURIComponent(url.pathname) === '/' ? '/index.html' : decodeURIComponent(url.pathname)
    const file = path.join(root, path.normalize(rel))
    if (!file.startsWith(root)) throw new Error('Bad path')
    const body = await readFile(file)
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' })
    res.end(body)
  } catch {
    res.writeHead(404).end()
  }
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const port = server.address().port

const executablePath =
  process.env.CHROME_PATH || (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined)
const browser = await chromium.launch({
  executablePath,
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
})

let failed = false
for (const target of ['/dist/index.html', '/Redshift.html']) {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`))
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !/Failed to load resource/.test(msg.text())) errors.push(`console: ${msg.text()}`)
  })
  await page.goto(`http://127.0.0.1:${port}${target}`, { waitUntil: 'load' })
  await page.waitForTimeout(1200)
  const title = await page.title()
  const startText = await page.locator('#go').textContent()
  await page.locator('#langBtn').click()
  const toggled = await page.locator('#go').textContent()
  await page.locator('#go').click()
  await page.waitForTimeout(1200)
  const menuHidden = await page.locator('#menu').evaluate((el) => el.hidden)
  const ok = title && startText?.trim() && toggled?.trim() && toggled !== startText && errors.length === 0
  console.log(
    `${ok ? 'PASS' : 'FAIL'} ${target} title="${title}" start="${startText?.trim()}" toggled="${toggled?.trim()}" playing=${menuHidden}`
  )
  if (!ok) {
    failed = true
    for (const err of errors) console.error('  ' + err)
  }
  await page.close()
}
await browser.close()
server.close()
if (failed) process.exit(1)
