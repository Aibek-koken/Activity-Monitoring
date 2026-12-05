import { expect, test } from '@playwright/test'

const sizes = [
  { label: '1440', width: 1440, height: 900 },
  { label: '1024', width: 1024, height: 768 },
  { label: '390', width: 390, height: 844 },
] as const

const roleRoutes = [
  { role: 'Translator', home: '/translator', routes: ['/translator'] },
  { role: 'Chief Editor', home: '/chief-editor', routes: ['/chief-editor'] },
  { role: 'Project Manager', home: '/project-manager', routes: ['/project-manager', '/project-manager/projects', '/project-manager/chief-editors', '/project-manager/progress', '/project-manager/monitoring', '/project-manager/requests'] },
] as const

test('capture loaded baseline role routes', async ({ page }) => {
  test.skip(!process.env.UX_CAPTURE_BASELINE, 'Baseline screenshots are frozen after stage 00 capture')
  for (const role of roleRoutes) {
    await page.goto('/login')
    await page.getByRole('button', { name: new RegExp(`^${role.role}`) }).click()
    await page.getByRole('button', { name: /^Sign in$/ }).click()
    await expect(page).toHaveURL(new RegExp(`${role.home}$`))
    for (const route of role.routes) {
      await page.goto(route)
      await expect(page.locator('.workspace-shell')).toBeVisible()
      await page.waitForLoadState('networkidle')
      await expect(page.locator('.workspace-main')).not.toContainText(/Loading (projects|activities|reviews|staffing|progress|monitoring|requests)/i)
      for (const size of sizes) {
        await page.setViewportSize({ width: size.width, height: size.height })
        await page.screenshot({ path: `../docs/ux-guide/screens-before/${role.home.slice(1)}/${route.replaceAll('/', '-').replace(/^-/, '')}-${size.label}.png`, fullPage: true })
      }
    }
    const detailLink = role.role === 'Translator'
      ? page.locator('a[href^="/translator/activities/"]').first()
      : role.role === 'Chief Editor'
        ? page.locator('a[href^="/chief-editor/reviews/"]').first()
        : page.locator('a[href^="/project-manager/projects/"]').first()
    if (role.role === 'Translator' || role.role === 'Chief Editor') {
      await page.goto(role.home)
      await page.waitForLoadState('networkidle')
      if (await detailLink.count()) {
        await detailLink.click()
        await page.waitForLoadState('networkidle')
        for (const size of sizes) {
          await page.setViewportSize({ width: size.width, height: size.height })
          await page.screenshot({ path: `../docs/ux-guide/screens-before/${role.home.slice(1)}/detail-${size.label}.png`, fullPage: true })
        }
      }
    }
    await page.getByRole('button', { name: /^Sign out$/ }).click()
    await expect(page).toHaveURL(/\/login$/)
  }
})
