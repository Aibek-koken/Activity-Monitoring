import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire(path.resolve(process.cwd(), 'package.json'))
const { chromium } = require('playwright')

const root = path.resolve(process.cwd(), '..')
const shotDir = path.join(root, 'final-delivery', 'testing', 'screenshots')
const mockDir = path.join(root, 'final-delivery', 'mockups', 'screens')
const base = 'http://127.0.0.1:5173'
const browser = await chromium.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' })
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 })
const page = await context.newPage()

async function shot(name) {
  await page.waitForLoadState('networkidle').catch(() => {})
  await page.waitForTimeout(600)
  const file = path.join(shotDir, `${name}.png`)
  await page.screenshot({ path: file, fullPage: false })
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
  if (await btn.count()) { await btn.click(); await page.waitForTimeout(800) }
}

await login('translator@easylang.local')
await shot('01-translator-activities')
await page.goto(`${base}/translator/activities/1/overview`)
await shot('02-translator-activity-overview')
await page.goto(`${base}/translator/activities/1/daily`)
await shot('03-translator-daily')
await page.goto(`${base}/translator/activities/1/estimate`)
await shot('04-translator-estimate')
await page.goto(`${base}/translator/activities/1/versions`)
await shot('05-translator-versions')
await logout()

await login('editor@easylang.local')
await shot('06-chief-editor-projects')
await page.goto(`${base}/chief-editor/queue`)
await shot('07-chief-editor-queue')
await page.goto(`${base}/chief-editor/workload`)
await shot('09-chief-editor-workload')
await logout()

await login('editor2@easylang.local')
await page.goto(`${base}/chief-editor/reviews/31`)
await shot('08-chief-editor-review')
await logout()

await login('manager@easylang.local')
await shot('10-manager-command-center')
await page.goto(`${base}/project-manager/projects`)
await shot('11-manager-projects')
await page.goto(`${base}/project-manager/projects/43`)
await shot('12-manager-project-detail')
await page.goto(`${base}/project-manager/staffing`)
await shot('14-manager-staffing')
await page.goto(`${base}/project-manager/chief-editors`)
await shot('15-manager-chief-editors')
await page.goto(`${base}/project-manager/progress`)
await shot('16-manager-monitoring')
await page.goto(`${base}/project-manager/performance`)
await shot('17-manager-performance')
await page.goto(`${base}/project-manager/requests`)
await shot('18-manager-edit-requests')
await page.goto(`${base}/project-manager/projects/43/activities/172`)
await shot('13-manager-activity-progress')
await page.goto(`${base}/project-manager/projects/43/activities/172/edit`)
await shot('19-manager-activity-edit')
await logout()

await browser.close()
console.log('done')
