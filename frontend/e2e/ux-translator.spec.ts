import { expect, test } from '@playwright/test'

const sizes = [
  { key: '1440', width: 1440, height: 900 },
  { key: '1024', width: 1024, height: 768 },
  { key: '390', width: 390, height: 844 },
] as const

async function signIn(page: import('@playwright/test').Page) {
  await page.goto('/login')
  await page.getByRole('button', { name: /^Translator/ }).click()
  await page.getByRole('button', { name: /^Sign in$/ }).click()
  await expect(page).toHaveURL(/\/translator$/)
}

function smallPdf() {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << >> >>',
  ]
  let value = '%PDF-1.4\n'
  const offsets = [0]
  for (let i = 0; i < objects.length; i++) {
    offsets.push(Buffer.byteLength(value))
    value += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`
  }
  const start = Buffer.byteLength(value)
  value += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (const offset of offsets.slice(1)) value += `${String(offset).padStart(10, '0')} 00000 n \n`
  value += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`
  return Buffer.from(value)
}

test('translator list, daily entry, estimate reminder and weekly version stay within budget', async ({ page }, info) => {
  test.skip(process.env.E2E_ISOLATED_DB !== 'true' || info.project.name !== 'desktop', 'Uses isolated demo data once.')
  await signIn(page)
  await expect(page.getByRole('region', { name: 'Assigned activities', exact: true })).toBeVisible()
  await expect(page.getByText('Privacy policy translation')).toBeVisible()
  await page.getByRole('searchbox').fill('EL-2026-001')
  await expect(page.locator('.activity-row')).toHaveCount(1)
  await expect(page).toHaveURL(/q=EL-2026-001/)
  await page.getByRole('searchbox').fill('')
  await expect(page.locator('.activity-row')).toHaveCount(3)
  for (const size of sizes) {
    await page.setViewportSize({ width: size.width, height: size.height })
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `list ${size.key}`).toBeLessThanOrEqual(1)
    await page.screenshot({ path: `../docs/ux-guide/screens-after/translator/list-${size.key}.png`, fullPage: true })
  }
  let dailyActions = 0
  await page.getByRole('link', { name: /Privacy policy translation/ }).click(); dailyActions++
  await expect(page.getByRole('heading', { name: 'Record daily work' })).toBeVisible()
  await expect(page.getByText('20.75 pages')).toBeVisible()
  for (const size of sizes) {
    await page.setViewportSize({ width: size.width, height: size.height })
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `detail ${size.key}`).toBeLessThanOrEqual(1)
    await page.screenshot({ path: `../docs/ux-guide/screens-after/translator/detail-${size.key}.png`, fullPage: true })
  }
  await page.getByLabel('Translated pages').fill('1.25')
  await page.getByRole('button', { name: 'Save record' }).click(); dailyActions++
  await expect(page.getByText('Daily record saved.')).toBeVisible()
  expect(dailyActions).toBeLessThanOrEqual(3)

  await page.goto('/translator')
  let estimateActions = 0
  await page.getByRole('button', { name: /Notifications/ }).click(); estimateActions++
  await page.getByRole('link', { name: 'Open weekly estimate' }).first().click(); estimateActions++
  await expect(page).toHaveURL(/#weekly-estimate$/)
  await expect(page.getByLabel('Remaining pages')).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: '../docs/ux-guide/screens-after/translator/estimate-390.png', fullPage: true })
  await page.getByLabel('Remaining pages').fill('110')
  await page.getByRole('button', { name: 'Save estimate' }).click(); estimateActions++
  await expect(page.getByText('Weekly estimate saved.')).toBeVisible()
  expect(estimateActions).toBeLessThanOrEqual(3)

  await page.goto('/translator')
  let weeklyActions = 0
  await page.getByRole('link', { name: /Privacy policy translation/ }).click(); weeklyActions++
  await expect(page.getByRole('heading', { name: "This week's version" })).toBeVisible()
  await page.locator('#weekly-translation-document').setInputFiles({ name: 'weekly.pdf', mimeType: 'application/pdf', buffer: smallPdf() }); weeklyActions++
  await page.getByRole('button', { name: 'Send weekly version' }).click(); weeklyActions++
  await expect(page.getByText(/This week's version sent/)).toBeVisible()
  expect(weeklyActions).toBeLessThanOrEqual(3)
})

test('correction feedback and rework remain usable at three widths', async ({ page }, info) => {
  test.skip(process.env.E2E_ISOLATED_DB !== 'true' || info.project.name !== 'desktop', 'Uses isolated demo data once.')
  await signIn(page)
  const href = await page.getByRole('link', { name: /Supplier contract appendix/ }).getAttribute('href')
  expect(href).toBeTruthy()
  await page.route(/\/api\/v1\/translator\/activities\/\d+\/reviews$/, async (route) => {
    await route.fulfill({ json: { reviews: [{ id: 88, cycleNumber: 1, kind: 'WEEKLY', result: 'CORRECTION_REQUESTED', submittedAt: '2026-12-04T09:00:00Z', feedback: 'Check the terminology on pages 2 and 3.', correctionPages: 2, correctionPageNumbers: [2, 3], annotationCount: 0 }] } })
  })
  await page.route(/\/api\/v1\/translator\/activities\/\d+$/, async (route) => {
    const response = await route.fetch()
    const detail = await response.json()
    detail.status = 'CORRECTION_REQUIRED'
    detail.permissions = { ...detail.permissions, canEditWorkRecords: true, canSubmitWeeklyVersion: false, hasOutstandingRework: true }
    detail.rework = { correctionPages: 2, reworkRecordedPages: 0, outstandingReworkPages: 2, remainingPages: null, totalRemainingPages: 2, hasWeeklyEstimate: false }
    await route.fulfill({ response, json: detail })
  })
  await page.goto(`${href}#correction`)
  await expect(page.getByRole('heading', { name: 'Corrections requested' })).toBeVisible()
  await expect(page.getByText('Check the terminology on pages 2 and 3.').first()).toBeVisible()
  await expect(page.getByText('Pages 2, 3 to redo').first()).toBeVisible()
  await expect(page.getByLabel('Pages reworked')).toBeVisible()
  for (const size of sizes) {
    await page.setViewportSize({ width: size.width, height: size.height })
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `correction ${size.key}`).toBeLessThanOrEqual(1)
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.screenshot({ path: `../docs/ux-guide/screens-after/translator/correction-${size.key}.png`, fullPage: true })
  }
})

test('assistant work is read-only where responsibility is required', async ({ page }, info) => {
  test.skip(process.env.E2E_ISOLATED_DB !== 'true' || info.project.name !== 'desktop', 'Uses isolated demo data once.')
  await signIn(page)
  await page.getByRole('link', { name: /Onboarding email sequence/ }).click()
  await page.getByRole('button', { name: /Weekly remaining estimate/ }).click()
  await expect(page.getByText('Only the responsible translator can update this estimate.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Send weekly version' })).toHaveCount(0)
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
})

test('assigned list explains empty and API error states and recovers on retry', async ({ page }, info) => {
  test.skip(process.env.E2E_ISOLATED_DB !== 'true' || info.project.name !== 'desktop', 'Uses isolated demo data once.')
  await signIn(page)
  let state: 'empty' | 'error' | 'live' = 'empty'
  await page.route(/\/api\/v1\/translator\/activities(?:\?.*)?$/, async (route) => {
    if (state === 'empty') await route.fulfill({ json: { activities: [] } })
    else if (state === 'error') await route.fulfill({ status: 503, json: { message: 'Unavailable' } })
    else await route.continue()
  })
  await page.reload()
  await expect(page.getByRole('heading', { name: 'No assigned activities' })).toBeVisible()
  state = 'error'
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Activities unavailable' })).toBeVisible()
  state = 'live'
  await page.getByRole('button', { name: 'Retry' }).click()
  await expect(page.getByText('Privacy policy translation')).toBeVisible()
})
