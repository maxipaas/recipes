// README-Screenshots mit Beispieldaten aufnehmen.
// Baut die App gegen eine Schein-Adresse, startet sie lokal und beantwortet alle
// Supabase-Anfragen im Browser selbst. Es wird kein echtes Projekt angesprochen.
//
//   npm run screenshots        (braucht Google Chrome)
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, statSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join, normalize } from 'node:path'
import puppeteer from 'puppeteer-core'
import * as demo from './demo-data.mjs'

const PORT = 4190
const ORIGIN = `http://localhost:${PORT}`
const SB = `${ORIGIN}/sb` // gleiche Herkunft: keine CORS-Vorabfragen
const OUT = 'docs/screenshots'
const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const DIST = join(tmpdir(), 'rezeptbuch-demo-dist')

// 1) Demo-Build
rmSync(DIST, { recursive: true, force: true })
execFileSync('npx', ['vite', 'build', '--outDir', DIST, '--emptyOutDir'], {
  stdio: 'inherit',
  env: { ...process.env, VITE_SUPABASE_URL: SB, VITE_SUPABASE_ANON_KEY: 'demo-anon-key' },
})
// Kleiner statischer Server mit SPA-Fallback (eine zweite "vite preview" lässt Vite nicht zu).
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon' }
const server = createServer(async (req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, ORIGIN).pathname)
  let file = normalize(join(DIST, pathname))
  if (!file.startsWith(DIST) || !existsSync(file) || statSync(file).isDirectory()) file = join(DIST, 'index.html')
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' })
  res.end(await readFile(file))
})
await new Promise((r) => server.listen(PORT, r))

// 2) Schein-Anmeldung (supabase-js liest sie aus localStorage)
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
const exp = Math.floor(Date.now() / 1000) + 30 * 24 * 3600
const session = {
  access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: demo.USER.id, exp, role: 'authenticated', email: demo.USER.email })}.demo`,
  refresh_token: 'demo', token_type: 'bearer', expires_in: 30 * 24 * 3600, expires_at: exp,
  user: { id: demo.USER.id, email: demo.USER.email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() },
}

const TABLES = {
  household: [demo.HOUSEHOLD], household_member: demo.MEMBERS, household_invite: [],
  recipe: demo.RECIPE_ROWS, category: demo.CATEGORIES,
  shopping_list: demo.LISTS, list_recipe: demo.LIST_RECIPES, shopping_item: demo.ITEMS, aisle_choice: [],
}

function answer(req) {
  const url = new URL(req.url())
  const path = url.pathname.slice('/sb'.length)
  const json = (body, status = 200) => req.respond({ status, contentType: 'application/json', body: JSON.stringify(body) })
  // Fotos: signierte Adressen ausgeben, dann die Datei aus docs/demo-photos liefern
  if (path.startsWith('/storage/v1/object/sign/recipe-images') && req.method() === 'POST') {
    const paths = JSON.parse(req.postData() ?? '{}').paths ?? []
    return json(paths.map((p) => ({ path: p, error: null, signedURL: `/object/sign/recipe-images/${p}?token=demo` })))
  }
  if (path.startsWith('/storage/v1/object/sign/recipe-images/demo/')) {
    const file = path.split('/').pop()
    return req.respond({ status: 200, contentType: 'image/jpeg', body: readFileSync(join("docs/demo-photos", file)) })
  }
  if (path.startsWith('/rest/v1/rpc/')) return json(null)
  if (path.startsWith('/rest/v1/')) {
    const rows = TABLES[path.slice('/rest/v1/'.length)] ?? []
    const wantsObject = (req.headers().accept ?? '').includes('vnd.pgrst.object')
    return json(wantsObject ? rows[0] ?? null : rows)
  }
  if (path.startsWith('/functions/v1/extract-recipe')) return json(demo.EXTRACT_RESULT)
  if (path.startsWith('/auth/v1/user')) return json(session.user)
  if (path.startsWith('/auth/v1/')) return json(session)
  return json({})
}

// 3) Browser im iPhone-Format (390 × 844, dreifache Auflösung)
mkdirSync(OUT, { recursive: true })
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true })
const page = await browser.newPage()
await page.setBypassServiceWorker(true)
await page.emulate({
  viewport: { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
})
await page.setRequestInterception(true)
page.on('request', (req) => (req.url().startsWith(SB) ? answer(req) : req.continue()))
await page.evaluateOnNewDocument((s) => {
  if (!localStorage.getItem('sb-localhost-auth-token')) localStorage.setItem('sb-localhost-auth-token', JSON.stringify(s))
}, session)

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const shot = async (name) => {
  await wait(700)
  await page.screenshot({ path: `${OUT}/${name}.png` })
  console.log(`✓ ${name}`)
}
const go = async (path) => {
  await page.goto(ORIGIN + path, { waitUntil: 'networkidle0' })
  await page.evaluate(() => document.fonts.ready)
  await wait(400)
}

try {
  await go('/')
  await page.evaluate(() => sessionStorage.clear())
  await go('/')
  await page.waitForFunction(() => document.querySelector('.book-card img')?.complete, { timeout: 5000 })
  await shot('01-rezeptbuch')

  await go('/rezept/r-auflauf')
  await page.waitForFunction(() => document.querySelector('.detail-hero img')?.complete, { timeout: 5000 })
  await shot('03-rezept')
  await page.evaluate(() => {
    const h = [...document.querySelectorAll('h2')].find((e) => e.textContent?.startsWith('Zubereitung'))
    window.scrollTo(0, (h?.getBoundingClientRect().top ?? 0) + window.scrollY - 70)
  })
  await shot('04-zubereitung')

  await go('/einkaufsliste')
  // "Erledigt" aufklappen, damit die runden Haken zu sehen sind
  await page.click('.done-toggle')
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await shot('05-einkaufsliste')

  await go('/einlesen')
  await page.type('#rezepttext', demo.EXTRACT_TEXT, { delay: 0 })
  const read = await page.$$('button')
  for (const b of read) if ((await b.evaluate((e) => e.textContent?.trim())) === 'Lesen') { await b.click(); break }
  await page.waitForSelector('.read-result', { timeout: 5000 })
  await page.evaluate(() => document.querySelector('.read-result')?.scrollIntoView({ block: 'start' }))
  await page.evaluate(() => window.scrollBy(0, -70))
  await shot('06-einlesen')
} finally {
  await browser.close()
  server.close()
}

// 4) Auf doppelte Auflösung verkleinern (780 px breit), das reicht für GitHub.
for (const f of ['01-rezeptbuch', '03-rezept', '04-zubereitung', '05-einkaufsliste', '06-einlesen']) {
  execFileSync('sips', ['--resampleWidth', '780', `${OUT}/${f}.png`], { stdio: 'ignore' })
}
