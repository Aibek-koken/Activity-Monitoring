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
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
const page = await context.newPage()
async function shot(name) {
  await page.waitForLoadState('networkidle').catch(() => {})
  await page.waitForTimeout(500)
  const f = path.join(shotDir, `${name}.png`)
  await page.screenshot({ path: f })
  fs.copyFileSync(f, path.join(mockDir, `${name}.png`))
  console.log('shot', name)
}
await page.goto(`${base}/login`)
await page.locator('#email').fill('manager@easylang.local')
await page.locator('#password').fill('Demo123!')
await page.getByRole('button', { name: 'Sign in' }).click()
await page.waitForURL(/\/project-manager/, { timeout: 20000 })
await page.goto(`${base}/project-manager/projects/43/activities/new`)
await shot('12b-manager-new-activity')
await page.goto(`${base}/project-manager/projects/43/activities/172/edit`)
await page.getByRole('button', { name: 'Edit activity' }).click()
await shot('19b-manager-edit-form')
await browser.close()
