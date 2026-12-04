import { expect, test } from '@playwright/test'

const roles = [
  { name: 'Translator', home: '/translator', routes: ['/translator'] },
  { name: 'Chief Editor', home: '/chief-editor', routes: ['/chief-editor'] },
  { name: 'Project Manager', home: '/project-manager', routes: ['/project-manager', '/project-manager/projects', '/project-manager/chief-editors', '/project-manager/progress', '/project-manager/monitoring', '/project-manager/requests'] },
] as const

test('shared workspace stays navigable and within each viewport', async ({ page }) => {
  for (const role of roles) {
    await page.goto('/login')
    await page.getByRole('button', { name: new RegExp(`^${role.name}`) }).click()
    await page.getByRole('button', { name: /^Sign in$/ }).click()
    await expect(page).toHaveURL(new RegExp(`${role.home}$`))
    for (const route of role.routes) {
      await page.goto(route)
      await expect(page.locator('.workspace-shell')).toBeVisible()
      await page.waitForLoadState('networkidle')
      for (const [width, height] of [[1440, 900], [1024, 768], [390, 844]] as const) {
        await page.setViewportSize({ width, height })
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
        expect(overflow, `${role.name} ${route} at ${width}px`).toBeLessThanOrEqual(1)
        if (width === 390) {
          const overlap = await page.evaluate(() => {
            const toggle = document.querySelector('.workspace-navigation-toggle')?.getBoundingClientRect()
            if (!toggle) return false
            return [...document.querySelectorAll('.workspace-sidebar__nav .nav-item')].some((item) => {
              const row = item.getBoundingClientRect()
              return toggle.left < row.right && toggle.right > row.left && toggle.top < row.bottom && toggle.bottom > row.top
            })
          })
          expect(overlap, `${role.name} navigation toggle must not cover a route`).toBe(false)
        }
        if (process.env.UX_PREVIEW && route === role.home && width !== 1024) {
          await page.screenshot({ path: `../docs/ux-guide/runs/preview/${role.home.slice(1)}-${width}.png` })
        }
      }
    }
    if (role.name === 'Translator') {
      await page.goto(role.home)
      await page.locator('a[href^="/translator/activities/"]').first().click()
      await expect(page.locator('.workspace-shell')).toBeVisible()
      for (const [width, height] of [[1440, 900], [1024, 768], [390, 844]] as const) {
        await page.setViewportSize({ width, height })
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
      }
    }
    if (role.name === 'Project Manager') {
      await page.goto('/project-manager/projects')
      const projectLink = page.locator('a[href^="/project-manager/projects/"]').first()
      if (await projectLink.count()) {
        await projectLink.click()
        await expect(page.locator('.workspace-shell')).toBeVisible()
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
      }
    }
    if (role.name === 'Project Manager') {
      for (const [label, path] of [['Projects', '/project-manager/projects'], ['Chief Editors', '/project-manager/chief-editors'], ['Activity Progress', '/project-manager/progress'], ['Monitoring', '/project-manager/monitoring'], ['Edit requests', '/project-manager/requests'], ['Staffing', '/project-manager']] as const) {
        await page.getByRole('navigation', { name: 'Workspace navigation' }).getByRole('link', { name: label, exact: true }).click()
        await expect(page).toHaveURL(new RegExp(`${path}$`))
      }
    }
    await page.goto(role.home)
    await page.keyboard.press('Tab')
    const outline = await page.evaluate(() => {
      const active = document.activeElement
      return active ? getComputedStyle(active).outlineWidth : '0px'
    })
    expect(Number.parseFloat(outline)).toBeGreaterThanOrEqual(3)
    await page.getByRole('button', { name: /^Sign out$/ }).click()
    await expect(page).toHaveURL(/\/login$/)
  }
})
