import { expect, test } from '@playwright/test'

const sizes = [
  { key: '1440', width: 1440, height: 900 },
  { key: '1024', width: 1024, height: 768 },
  { key: '390', width: 390, height: 844 },
] as const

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

async function signIn(page: import('@playwright/test').Page, role: 'Translator' | 'Chief Editor') {
  await page.goto('/login')
  await page.getByRole('button', { name: new RegExp(`^${role}`) }).click()
  await page.getByRole('button', { name: /^Sign in$/ }).click()
  await expect(page).toHaveURL(role === 'Translator' ? /\/translator$/ : /\/chief-editor$/)
}

async function capture(page: import('@playwright/test').Page, state: string) {
  for (const size of sizes) {
    await page.setViewportSize({ width: size.width, height: size.height })
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${state} ${size.key} overflow`).toBeLessThanOrEqual(1)
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.screenshot({ path: `../docs/ux-guide/screens-after/chief-editor/${state}-${size.key}.png` })
  }
}

test('next review, PDF workbench, checking time and immutable decision', async ({ page }, info) => {
  test.skip(process.env.E2E_ISOLATED_DB !== 'true' || info.project.name !== 'desktop', 'Uses an isolated demo database.')
  await signIn(page, 'Translator')
  await page.getByRole('link', { name: /Privacy policy translation/ }).click()
  await page.locator('#weekly-translation-document').setInputFiles({ name: 'review.pdf', mimeType: 'application/pdf', buffer: smallPdf() })
  await page.getByRole('button', { name: 'Send weekly version' }).click()
  await expect(page.getByText(/This week's version sent/)).toBeVisible()
  await page.getByRole('button', { name: /^Sign out$/ }).click()
  await expect(page).toHaveURL(/\/login$/)
  await signIn(page, 'Chief Editor')
  await expect(page.getByRole('heading', { name: 'Next open review' })).toBeVisible()
  await expect(page.getByText('1 without an estimate')).toBeVisible()
  await capture(page, 'queue')
  await page.getByRole('button', { name: /Central Asia Legal Portal/ }).click()
  await expect(page.getByRole('heading', { name: 'Open versions' })).toBeVisible()
  await capture(page, 'project-queue')
  await page.locator('#review-kind').selectOption('WEEKLY')
  await expect(page.locator('.review-queue-row')).toHaveCount(1)
  await page.goto('/chief-editor')
  await expect(page.getByRole('heading', { name: 'Next open review' })).toBeVisible()

  let openActions = 0
  await page.locator('.editor-next__action').click(); openActions++
  await expect(page.getByRole('heading', { name: 'Submitted document' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Approve version' })).toBeVisible()
  expect(openActions).toBeLessThanOrEqual(2)
  const reviewUrl = page.url()
  await expect(page.getByRole('region', { name: 'PDF review viewer' })).toBeVisible()
  await expect(page.locator('.pdf-page canvas')).toBeVisible()
  await expect(page.locator('.pdf-review__state')).toHaveCount(0)
  await capture(page, 'review-open')
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.getByRole('button', { name: 'Box', exact: true }).click()
  const pdfPage = page.locator('.pdf-page')
  const box = await pdfPage.boundingBox()
  expect(box).toBeTruthy()
  await page.mouse.move(box!.x + 90, box!.y + 90)
  await page.mouse.down()
  await page.mouse.move(box!.x + 190, box!.y + 160)
  await page.mouse.up()
  await expect(page.getByText('New box')).toBeVisible()
  await page.getByLabel('Comment').fill('Check the term here.')
  await page.getByRole('button', { name: 'Save note' }).click()
  await expect(page.getByText('Check the term here.')).toBeVisible()
  await capture(page, 'review-marked')
  await page.locator('.annotation-panel').scrollIntoViewIfNeeded()
  await page.screenshot({ path: '../docs/ux-guide/screens-after/chief-editor/review-marks-390.png' })
  await page.getByLabel('Hours').fill('1')
  await page.getByLabel('Minutes').fill('15')
  await page.getByRole('button', { name: 'Save expected time' }).click()
  await expect(page.getByText('Expected time saved.')).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('link', { name: 'Make decision' }).click()
  await expect(page.getByRole('button', { name: 'Approve version' })).toBeInViewport()
  await page.screenshot({ path: '../docs/ux-guide/screens-after/chief-editor/review-decision-390.png' })
  await page.locator('#review-feedback').fill('Correct the marked term.')
  await page.getByLabel('Pages to redo if returned').fill('1')
  await page.getByRole('button', { name: 'Return for correction' }).click()
  await expect(page.getByRole('dialog', { name: 'Return this version?' })).toBeVisible()
  await page.screenshot({ path: '../docs/ux-guide/screens-after/chief-editor/review-return-confirm-390.png' })
  await page.getByRole('button', { name: 'Keep reviewing' }).click()
  let decisionActions = 0
  await page.getByRole('button', { name: 'Approve version' }).click(); decisionActions++
  await expect(page.getByRole('dialog', { name: 'Approve this version?' })).toBeVisible()
  await page.getByRole('button', { name: 'Confirm approval' }).click(); decisionActions++
  expect(decisionActions).toBeLessThanOrEqual(2)
  await expect(page).toHaveURL(/\/chief-editor\?project=/)
  await page.goto(reviewUrl)
  await expect(page.getByRole('heading', { name: 'Closed review' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Approve version' })).toHaveCount(0)
  await expect(page.getByLabel('Hours')).toHaveCount(0)
  await capture(page, 'review-closed')
})
