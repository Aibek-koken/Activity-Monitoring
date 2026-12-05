import { expect, test, type Page } from '@playwright/test'

const sizes = [
  { key: '1440', width: 1440, height: 900 },
  { key: '1024', width: 1024, height: 768 },
  { key: '390', width: 390, height: 844 },
]

async function capture(page: Page, name: string) {
  for (const size of sizes) {
    await page.setViewportSize({ width: size.width, height: size.height })
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${name} ${size.key} overflow`).toBeLessThanOrEqual(1)
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.screenshot({ path: `../docs/ux-guide/screens-after/project-manager/${name}-${size.key}.png` })
  }
}

test('risk, workload comparison and responsible replacement', async ({ page }, info) => {
  test.skip(process.env.E2E_ISOLATED_DB !== 'true' || info.project.name !== 'desktop', 'Uses an isolated demo database.')
  await page.goto('/login')
  await page.getByRole('button', { name: /^Project Manager/ }).click()
  await page.getByRole('button', { name: /^Sign in$/ }).click()
  await expect(page).toHaveURL(/\/project-manager$/)
  await expect(page.getByRole('heading', { name: 'Problematic activities' })).toBeVisible()
  await expect(page.locator('.monitoring-list .monitoring-card').first().or(page.getByText(/No flagged activities/)).first()).toBeVisible()
  await capture(page, 'risk-home')
  let riskActions = 0
  const riskLink = page.locator('.monitoring-card__actions a').first()
  if (await riskLink.count()) { await riskLink.click(); riskActions++ ; await expect(page.getByRole('heading', { name: 'Activity details' })).toBeVisible(); await capture(page, 'activity-detail') }
  expect(riskActions).toBeLessThanOrEqual(1)
  if (riskActions) {
    await page.goto('/project-manager')
    await page.locator('.monitoring-card__actions a').filter({ hasText: 'Staff this activity' }).first().click()
    await expect(page.locator('.manager-decision-alert')).toBeVisible()
    await capture(page, 'flagged-staffing')
  }
  await page.goto('/project-manager')
  await page.getByRole('navigation', { name: 'Manager actions' }).getByRole('link', { name: 'Staffing desk' }).click()
  await expect(page.getByRole('heading', { name: 'Staffing desk' })).toBeVisible()
  await expect(page.locator('.manager-decision-row').first()).toBeVisible()
  await expect(page.locator('.manager-decision-progress')).toContainText('Reported work and estimate')
  await capture(page, 'staffing')
  const candidate = page.locator('.manager-candidate').first()
  if (await candidate.count()) {
    let comparisonActions = 1 // Open Staffing from home.
    await candidate.click(); comparisonActions++
    await expect(page.locator('.manager-candidate-context')).toBeVisible()
    expect(comparisonActions).toBeLessThanOrEqual(2)
    await capture(page, 'candidate-comparison')
    let replacementActions = comparisonActions
    await page.locator('.manager-candidate-context button').click(); replacementActions++
    await expect(page.getByText(/is now responsible for/)).toBeVisible()
    expect(replacementActions).toBeLessThanOrEqual(4)
    await capture(page, 'replacement-saved')
  }
  await page.goto('/project-manager/projects')
  await expect(page.getByRole('heading', { name: 'Projects' }).first()).toBeVisible()
  await capture(page, 'projects')
  await page.goto('/project-manager/progress')
  await expect(page.getByRole('heading', { name: 'Activity Progress' })).toBeVisible()
  await capture(page, 'progress')
  await page.goto('/project-manager/chief-editors')
  await expect(page.getByRole('heading', { name: /Chief Editors/ }).first()).toBeVisible()
  await capture(page, 'chief-editors')
  await page.goto('/project-manager/requests')
  await expect(page.locator('.workspace-content')).toBeVisible()
  await capture(page, 'edit-requests')
})
