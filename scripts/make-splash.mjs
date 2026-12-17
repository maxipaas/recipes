// Erzeugt public/splash.webp (Waschbär freigestellt, für die Start-Animation):
// node scripts/make-splash.mjs <bild.png>
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
const require = createRequire(import.meta.url)
const puppeteer = require('puppeteer-core')
const src = process.argv[2]
const img = 'data:image/png;base64,' + readFileSync(src).toString('base64')
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true })
const page = await browser.newPage()
const data = await page.evaluate(async (img) => {
  const im = new Image(); im.src = img; await im.decode()
  const H = 1000, W = Math.round(im.width * H / im.height)
  const c = document.createElement('canvas'); c.width = W; c.height = H
  c.getContext('2d').drawImage(im, 0, 0, W, H)
  return c.toDataURL('image/webp', 0.86)
}, img)
writeFileSync('public/splash.webp', Buffer.from(data.split(',')[1], 'base64'))
await browser.close()
