import { test, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { APP, openZip, waitVerified, bundleId } from './helpers'

// Exports from a panel menu, with provenance (adapted from phoskintime-vis tests/e2e/export.spec.ts, see NOTICE).
async function exportAs(page: Page, panel: string, fmt: string) {
  const card = page.locator(`[data-panel="${panel}"]`)
  await card.scrollIntoViewIfNeeded()
  await expect(card.locator('.loading')).toHaveCount(0, { timeout: 30_000 })
  await card.locator('[data-testid=panel-menu]').click()
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), card.locator(`[data-testid=export-${fmt}]`).click()])
  return { name: dl.suggestedFilename(), bytes: readFileSync((await dl.path())!) }
}

test('PNG, SVG, PDF and CSV of a panel carry the bundle id and producer', async ({ page }) => {
  test.setTimeout(180_000)
  await page.goto(APP + '#/fit')
  await openZip(page, 'synthetic')
  await waitVerified(page)
  const id = bundleId('synthetic')
  const short = id.slice(5, 13)
  const png = await exportAs(page, 'fit-gof', 'png')
  expect(png.name).toMatch(new RegExp(`^fit-gof_${short}_\\d{8}\\.png$`))
  expect([...png.bytes.subarray(1, 4)].map((c) => String.fromCharCode(c)).join('')).toBe('PNG')
  expect(png.bytes.toString('latin1')).toContain(id)
  const svg = await exportAs(page, 'fit-gof', 'svg')
  expect(svg.bytes.toString('utf8')).toContain('<svg')
  const pdf = await exportAs(page, 'fit-gof', 'pdf')
  expect(pdf.bytes.subarray(0, 5).toString('latin1')).toBe('%PDF-')
  const csv = (await exportAs(page, 'fit-gof', 'csv')).bytes.toString('utf8')
  expect(csv).toContain(`# bundle_id: ${id}`)
  expect(csv).toContain('# producer: KinOpt 0.11.0')
  expect(csv).toContain('# empty field = null (missing value, never zero)')
  expect(csv).not.toContain('UNVERIFIED')
})

test('exports of an unverified bundle are marked UNVERIFIED', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto(APP + '#/diag')
  await openZip(page, 'variants/tampered')
  await page.locator('[data-testid=open-unverified]').click()
  await waitVerified(page, 'unverified')
  const csv = (await exportAs(page, 'diag-constraints', 'csv')).bytes.toString('utf8')
  expect(csv.split('\n')[0]).toMatch(/^# UNVERIFIED/)
  const pdf = (await exportAs(page, 'diag-constraints', 'pdf')).bytes.toString('latin1')
  expect(pdf).toContain('UNVERIFIED')
})

test('every panel exports as SVG (or explains why it needs a wider preset), never fails', async ({ page }) => {
  test.setTimeout(600_000)
  await page.goto(APP)
  await openZip(page, 'synthetic')
  await waitVerified(page)
  const failures: string[] = []
  const fits: string[] = []
  for (const sec of ['inputs', 'fit', 'activity', 'weights', 'control', 'network', 'starts', 'diag']) {
    await page.evaluate((h) => (location.hash = h), `#/${sec}`)
    const ids = await page.locator('[data-panel][data-available=true]').evaluateAll((els) => els.map((e) => e.getAttribute('data-panel')!))
    for (const id of ids) {
      if (id === 'diag-other') continue
      const card = page.locator(`[data-panel="${id}"]`)
      await card.scrollIntoViewIfNeeded()
      await expect(card.locator('.loading')).toHaveCount(0, { timeout: 30_000 })
      await card.locator('[data-testid=panel-menu]').click()
      const dl = page.waitForEvent('download', { timeout: 30_000 }).then(() => 'download').catch(() => 'none')
      await card.locator('[data-testid=export-svg]').click()
      const fit = page.locator('dialog[open] [role=alert]')
      const outcome = await Promise.race([dl, fit.waitFor({ timeout: 30_000 }).then(() => 'fit').catch(() => 'none')])
      const toast = await page.locator('.toast').textContent().catch(() => null)
      if (toast?.startsWith('Export failed')) failures.push(`${id}: ${toast}`)
      else if (outcome === 'fit') {
        fits.push(id)
        await page.locator('dialog[open]').getByRole('button', { name: 'Cancel' }).click()
      } else if (outcome !== 'download') failures.push(`${id}: no download and no fit dialog`)
    }
  }
  console.log(`panels needing a wider preset at 85 mm: ${fits.join(', ') || 'none'}`)
  expect(failures).toEqual([])
})
