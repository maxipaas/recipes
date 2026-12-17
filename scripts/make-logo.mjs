// Erzeugt public/logo.png aus der Waschbär-Zeichnung: node scripts/make-logo.mjs <bild.png> public/logo.png big
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
const require = createRequire(import.meta.url)
const puppeteer = require('puppeteer-core')
const [src, out, variant] = process.argv.slice(2)
const img = 'data:image/png;base64,' + readFileSync(src).toString('base64')
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true })
const page = await browser.newPage()
const data = await page.evaluate(async (img, variant) => {
  const im = new Image(); im.src = img; await im.decode()
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S
  const g = c.getContext('2d')
  g.beginPath(); g.roundRect(0, 0, S, S, 115); g.clip()
  g.fillStyle = '#FF7A45'; g.fillRect(0, 0, S, S) // einfarbig, damit die Ränder der App-Icons nahtlos passen
  // Ausschnitt: Mütze, Kopf, Kochlöffel; der Körper läuft unten aus dem Bild
  const sx = 30, sy = 0, sw = 1540, size = variant === 'big' ? 400 : 370
  const k = size / sw, dx = (S - size) / 2 + 3, dy = variant === 'big' ? 55 : 70
  const sh = (S - dy) / k
  g.shadowColor = 'rgba(80,30,10,0.22)'; g.shadowBlur = 14; g.shadowOffsetY = 4
  g.drawImage(im, sx, sy, sw, sh, dx, dy, size, sh * k)
  return c.toDataURL('image/png')
}, img, variant)
writeFileSync(out, Buffer.from(data.split(',')[1], 'base64'))
await browser.close()
