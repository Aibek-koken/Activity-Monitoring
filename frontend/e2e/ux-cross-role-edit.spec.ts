import { expect, test, type Page } from '@playwright/test'

async function signIn(page: Page, role: 'Translator' | 'Project Manager') {
  await page.goto('/login')
  await page.getByRole('button', { name: new RegExp(`^${role}`) }).click()
  await page.getByRole('button', { name: /^Sign in$/ }).click()
  await expect(page).toHaveURL(role === 'Translator' ? /\/translator$/ : /\/project-manager$/)
}

async function captureRequests(page: Page) {
  if (process.env.UX_CAPTURE_INTEGRATION !== '1') return
  for (const size of [
    { key: '1440', width: 1440, height: 900 },
    { key: '1024', width: 1024, height: 768 },
    { key: '390', width: 390, height: 844 },
  ]) {
    await page.setViewportSize({ width: size.width, height: size.height })
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `edit requests ${size.key} overflow`).toBeLessThanOrEqual(1)
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.screenshot({ path: `../docs/ux-guide/screens-after/project-manager/edit-request-live-${size.key}.png` })
  }
}

test('old daily record request, manager decision and one approved edit stay within budget', async ({ page }, info) => {
  test.skip(process.env.E2E_ISOLATED_DB !== 'true' || info.project.name !== 'desktop', 'Requires a disposable database.')
  await signIn(page, 'Translator')
  let requestActions = 0
  await page.getByRole('link', { name: /Privacy policy translation/ }).click(); requestActions++
  await page.getByRole('button', { name: 'Show history' }).last().click(); requestActions++
  await page.getByRole('button', { name: 'Request edit' }).first().click(); requestActions++
  await expect(page.getByRole('dialog', { name: 'Request a record edit' })).toBeVisible()
  await page.getByLabel('Reason').fill('Correct a transcribed daily page count.')
  await page.getByRole('button', { name: 'Send request' }).click(); requestActions++
  await expect(page.getByRole('button', { name: 'Request pending' })).toBeVisible()
  expect(requestActions).toBeLessThanOrEqual(4)
  const activityUrl = page.url()
  await page.getByRole('button', { name: /^Sign out$/ }).click()
  await expect(page).toHaveURL(/\/login$/)

  await signIn(page, 'Project Manager')
  await page.getByRole('navigation', { name: 'Manager actions' }).getByRole('link', { name: 'Edit requests' }).click()
  await expect(page.getByText('Correct a transcribed daily page count.')).toBeVisible()
  await expect(page.locator('.manager-request')).toContainText('Pending decision')
  await captureRequests(page)
  await page.getByRole('button', { name: 'Approve one edit' }).click()
  await expect(page.locator('.manager-request')).toContainText('Approved for one edit')
  await page.getByRole('button', { name: /^Sign out$/ }).click()
  await expect(page).toHaveURL(/\/login$/)

  await signIn(page, 'Translator')
  let editActions = 0
  await page.goto('/translator')
  await page.getByRole('link', { name: /Privacy policy translation/ }).click(); editActions++
  expect(page.url()).toBe(activityUrl)
  await page.getByRole('button', { name: 'Show history' }).last().click(); editActions++
  await page.getByRole('button', { name: 'Edit once' }).click(); editActions++
  await page.getByLabel('Translated pages').fill('13.25')
  await page.getByRole('button', { name: 'Update record' }).click(); editActions++
  await expect(page.getByText('Daily record updated.')).toBeVisible()
  expect(editActions).toBeLessThanOrEqual(4)
  await expect(page.getByRole('button', { name: 'Edit once' })).toHaveCount(0)
})
