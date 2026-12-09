import { expect, test, type Page } from '@playwright/test'

async function login(page: Page, email: string, workspace: RegExp) {
  await page.goto('/login')
  await page.locator('#email').fill(email)
  await page.locator('#password').fill('Demo123!')
  await page.getByRole('button', { name: /^Sign in$/ }).click()
  await expect(page).toHaveURL(workspace, { timeout: 40_000 })
}

test('read-only role workspaces and cross-role denial', async ({ page }) => {
  await login(page, 'translator@easylang.local', /\/translator$/)
  await expect(page.getByRole('heading', { name: 'Assigned activities' })).toBeVisible()
  await page.goto('/translator/activities/1')
  await expect(page.getByRole('heading', { name: /Privacy policy translation/ }).first()).toBeVisible()
  const denied = await page.evaluate(async () => {
    const response = await fetch('/api/v1/project-manager/projects', { credentials: 'include' })
    return response.status
  })
  expect(denied).toBe(403)

  await page.getByRole('button', { name: 'Sign out' }).click()
  await login(page, 'editor@easylang.local', /\/chief-editor$/)
  await expect(page.getByRole('heading', { name: 'Projects' }).first()).toBeVisible()
  await page.goto('/chief-editor/queue')
  await expect(page.getByRole('heading', { name: 'Open versions' })).toBeVisible()
  await page.goto('/chief-editor/workload')
  await expect(page.getByRole('heading', { name: /Workload/ }).first()).toBeVisible()

  await page.getByRole('button', { name: 'Sign out' }).click()
  await login(page, 'manager@easylang.local', /\/project-manager$/)
  await expect(page.getByRole('heading', { name: 'Manager command center' })).toBeVisible()
  await page.goto('/project-manager/progress')
  await expect(page.getByRole('heading', { name: 'Activity monitoring' })).toBeVisible()
  await page.goto('/project-manager/staffing')
  await expect(page.getByRole('heading', { name: /Staffing/ }).first()).toBeVisible()
  await page.goto('/project-manager/performance')
  await expect(page.getByRole('heading', { name: 'Translator performance' })).toBeVisible()
})
