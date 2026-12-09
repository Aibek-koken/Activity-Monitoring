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

const base = process.env.E2E_BASE_URL || 'http://127.0.0.1:5173'
const browser = await chromium.launch({
  headless: true,
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
})
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 })
const page = await context.newPage()
const errors = []
page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()) })
page.on('pageerror', (err) => errors.push(String(err)))

async function shot(name, { full = false } = {}) {
  await page.waitForLoadState('networkidle').catch(() => {})
  await page.waitForTimeout(500)
  const file = path.join(shotDir, `${name}.png`)
  await page.screenshot({ path: file, fullPage: full })
  fs.copyFileSync(file, path.join(mockDir, `${name}.png`))
  console.log('shot', name, page.url())
}

async function login(email) {
  await page.goto(`${base}/login`)
  await page.locator('#email').fill(email)
  await page.locator('#password').fill('Demo123!')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL(/\/(translator|chief-editor|project-manager)/, { timeout: 20000 })
}

async function logout() {
  const btn = page.getByRole('button', { name: 'Sign out' })
  if (await btn.count()) {
    await btn.click()
    await page.waitForURL(/\/login|\/$/, { timeout: 15000 }).catch(() => {})
  }
}

// Translator
await login('translator@easylang.local')
await shot('01-translator-activities', { full: true })
const translatorActivity = page.getByRole('region', { name: 'Assigned activities' }).getByRole('link', { name: /EL-2026-001/ }).first()
if (await translatorActivity.count()) {
  await translatorActivity.click()
  await page.waitForURL(/\/translator\/activities\//, { timeout: 15000 }).catch(() => {})
  await shot('02-translator-activity-overview', { full: true })
  for (const [section, name] of [['Daily record', '03-translator-daily'], ['Weekly estimate', '04-translator-estimate'], ['Versions', '05-translator-versions']]) {
    const link = page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: section })
    if (await link.count()) {
      await link.click()
      await shot(name, { full: true })
    }
  }
}
await logout()

// Chief Editor
await login('editor@easylang.local')
await shot('06-chief-editor-projects', { full: true })
await page.goto(`${base}/chief-editor/queue`)
await shot('07-chief-editor-queue', { full: true })
const reviewLink = page.locator('.review-queue').getByRole('link').first()
if (await reviewLink.count()) {
  await reviewLink.click()
  await shot('08-chief-editor-review', { full: true })
}
await page.goto(`${base}/chief-editor/workload`)
await shot('09-chief-editor-workload', { full: true })
await logout()

// Project Manager
await login('manager@easylang.local')
await shot('10-manager-command-center', { full: true })
await page.goto(`${base}/project-manager/projects`)
await shot('11-manager-projects', { full: true })
const projectLink = page.locator('.manager-project-row, a').filter({ hasText: /Central Asia Legal Portal|Retail Launch|Healthcare|Banking|Demo/ }).first()
if (await projectLink.count()) {
  await projectLink.click()
  await page.waitForTimeout(800)
  await shot('12-manager-project-detail', { full: true })
  const activityLink = page.locator('a[href*="/activities/"]').first()
  if (await activityLink.count()) {
    await activityLink.click()
    await page.waitForTimeout(800)
    await shot('13-manager-activity-progress', { full: true })
  }
}
for (const [route, name] of [
  ['/project-manager/staffing', '14-manager-staffing'],
  ['/project-manager/chief-editors', '15-manager-chief-editors'],
  ['/project-manager/progress', '16-manager-monitoring'],
  ['/project-manager/performance', '17-manager-performance'],
  ['/project-manager/requests', '18-manager-edit-requests'],
]) {
  await page.goto(`${base}${route}`)
  await shot(name, { full: true })
}
await page.goto(`${base}/project-manager/projects`)
const editLink = page.locator('a[href$="/edit"]').first()
if (await editLink.count()) {
  await editLink.click()
  await shot('19-manager-activity-edit', { full: true })
}
await logout()

// Mobile evidence
await page.setViewportSize({ width: 390, height: 844 })
await login('translator@easylang.local')
await shot('20-mobile-translator', { full: true })
await logout()
await login('manager@easylang.local')
await page.goto(`${base}/project-manager/staffing`)
await shot('21-mobile-manager-staffing', { full: true })
await logout()

fs.writeFileSync(path.join(shotDir, 'browser-console-errors.txt'), errors.length ? errors.join('\n') : 'No console errors captured during the evidence run.\n')
console.log('console errors:', errors.length)
await browser.close()
