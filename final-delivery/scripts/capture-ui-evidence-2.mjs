import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire(path.resolve(process.cwd(), 'package.json'))
const { chromium } = require('playwright')

const root = path.resolve(process.cwd(), '..')
const shotDir = path.join(root, 'final-delivery', 'testing', 'screenshots')
const mockDir = path.join(root, 'final-delivery', 'mockups', 'screens')
fs.mkdirSync(shotDir, { recursive: true })
fs.mkdirSync(mockDir, { recursive: true })
const base = 'http://127.0.0.1:5173'

const browser = await chromium.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' })

async function makePage(width = 1440, height = 1000) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 })
  return { context, page: await context.newPage() }
}

async function shot(page, name, full = false) {
  await page.waitForLoadState('networkidle').catch(() => {})
  await page.waitForTimeout(500)
  const file = path.join(shotDir, `${name}.png`)
  await page.screenshot({ path: file, fullPage: full })
  fs.copyFileSync(file, path.join(mockDir, `${name}.png`))
  console.log('shot', name, page.url())
}

async function login(page, email) {
  await page.goto(`${base}/login`)
  await page.locator('#email').fill(email)
  await page.locator('#password').fill('Demo123!')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL(/\/(translator|chief-editor|project-manager)/, { timeout: 20000 })
}

// Public screens
{
  const { context, page } = await makePage()
  await page.goto(`${base}/`)
  await shot(page, '00-landing', true)
  await page.goto(`${base}/login`)
  await shot(page, '01-login')
  await context.close()
}

// Chief Editor review detail (use a review owned by Sofia/editor2)
{
  const { context, page } = await makePage()
  await login(page, 'editor2@easylang.local')
  await page.goto(`${base}/chief-editor/reviews/31`)
  await shot(page, '08-chief-editor-review', true)
  await page.goto(`${base}/chief-editor/reviews/30`)
  await shot(page, '08b-chief-editor-review-weekly', true)
  await context.close()
}

// Manager progress + edit
{
  const { context, page } = await makePage()
  await login(page, 'manager@easylang.local')
  await page.goto(`${base}/project-manager/progress`)
  await page.waitForTimeout(800)
  const row = page.locator('a[href*="/activities/"]').filter({ hasNotText: /new/i }).first()
  if (await row.count()) {
    const href = await row.getAttribute('href')
    await page.goto(`${base}${href}`)
    await shot(page, '13-manager-activity-progress', true)
    await page.goto(`${base}${href.replace(/\/$/, '')}/edit`)
    await shot(page, '19-manager-activity-edit', true)
  }
  await context.close()
}

// Notifications panel
{
  const { context, page } = await makePage()
  await login(page, 'translator@easylang.local')
  const bell = page.getByRole('button', { name: /Notifications/ })
  if (await bell.count()) {
    await bell.click()
    await shot(page, '06-notifications')
  }
  await context.close()
}

// Mobile translator
{
  const { context, page } = await makePage(390, 844)
  await login(page, 'translator@easylang.local')
  await shot(page, '20-mobile-translator', true)
  await context.close()
}

// Mobile manager
{
  const { context, page } = await makePage(390, 844)
  await login(page, 'manager@easylang.local')
  await page.goto(`${base}/project-manager/staffing`)
  await shot(page, '21-mobile-manager-staffing', true)
  await context.close()
}

await browser.close()
console.log('done')
