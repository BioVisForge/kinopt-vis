import { test, expect } from '@playwright/test'
import { APP, openZip, openFolder, waitVerified, renderSectionPanels, watchErrors, watchNetwork, goSection, SECTIONS, PANEL_SECTIONS, bundleId } from './helpers'

for (const form of ['zip', 'folder'] as const) {
  test(`synthetic bundle opens as ${form}, verifies, and every section opens without network or errors`, async ({ page }) => {
    const errors = watchErrors(page)
    const net = watchNetwork(page)
    await page.goto(APP)
    if (form === 'zip') await openZip(page, 'synthetic')
    else await openFolder(page, 'synthetic')
    await waitVerified(page)
    await expect(page.locator('[data-testid=bundle-id]')).toHaveText(bundleId('synthetic'))
    await expect(page.locator('[data-testid=ov-transform]')).toHaveText('none')
    await expect(page.locator('[data-testid=tile-starts]')).toContainText('/4')
    await expect(page.locator('[data-testid=ov-counts]')).toContainText('sites')
    await expect(page.locator('[data-testid=ov-model]')).toContainText('transform')
    // the Compare entry appears once a second bundle is open (as in phoskintime-vis)
    await openZip(page, 'synthetic-clip')
    await expect(page.locator('[data-testid=nav-compare]')).toBeVisible()
    await page.locator('.chip-main').first().click()
    for (const s of SECTIONS) {
      await goSection(page, s)
      await expect(page.locator(`[data-testid=nav-${s}]`)).toHaveAttribute('aria-current', 'page')
      if (s === 'compare') await expect(page.locator('[data-testid=compare-ready]')).toBeVisible({ timeout: 60_000 })
      if ((PANEL_SECTIONS as readonly string[]).includes(s)) {
        for (const p of await renderSectionPanels(page)) {
          // diag-other is a data view (no plot)
          if (p.available) { if (p.id !== 'diag-other') expect(p.marks, `${p.id} has marks`).toBeGreaterThan(3) }
          else expect(p.text, `${p.id} gives a reason`).toMatch(/Not available\.\s+\S/)
        }
      }
    }
    expect(errors, errors.join('\n')).toEqual([])
    expect(net, net.join('\n')).toEqual([])
  })
}

test('constraint panel renders the checks with tolerance lines', async ({ page }) => {
  await page.goto(APP + '#/diag')
  await openZip(page, 'synthetic')
  await waitVerified(page)
  const card = page.locator('[data-panel="diag-constraints"]')
  await card.scrollIntoViewIfNeeded()
  await expect(card).toHaveAttribute('data-available', 'true')
  await expect(card.locator('svg circle, svg path').first()).toBeVisible()
  await card.locator('[data-testid=panel-menu]').click()
  await card.getByRole('menuitem', { name: /View data/ }).click()
  await expect(card.locator('.raw tbody tr')).not.toHaveCount(0)
})

test('tampered bundle is refused with the file named; "Open unverified" opens it with a banner', async ({ page }) => {
  const errors = watchErrors(page)
  await page.goto(APP)
  await openZip(page, 'variants/tampered')
  const err = page.locator('[data-testid=load-error]')
  await expect(err).toHaveAttribute('data-kind', 'refused')
  await expect(err).toContainText('tables/knockouts.parquet')
  await expect(page.locator('[data-testid=bundle-header]')).toHaveCount(0)
  await err.locator('[data-testid=open-unverified]').click()
  await waitVerified(page, 'unverified')
  await expect(page.locator('[data-testid=unverified-banner]')).toBeVisible()
  await goSection(page, 'diag')
  await expect(page.locator('[data-testid=unverified-banner]')).toBeVisible()
  await expect(page.locator('[data-panel="diag-constraints"] .status-unverified')).toBeVisible()
  await expect(page.locator('[data-testid=problem-list]')).toContainText('knockouts')
  expect(errors).toEqual([])
})

test('a listed file that is absent is refused', async ({ page }) => {
  await page.goto(APP)
  await openZip(page, 'variants/missing-listed-file')
  await expect(page.locator('[data-testid=load-error]')).toContainText('curve_similarity.parquet is listed in the manifest but absent')
})

test('unlisted extra file: opens verified with a warning', async ({ page }) => {
  await page.goto(APP)
  await openZip(page, 'variants/unlisted-file')
  await waitVerified(page)
  await expect(page.locator('[data-testid=bundle-warning]')).toContainText('notes/extra.txt')
})

for (const [fx, kind, text] of [
  ['variants/schema-2', 'unsupported-version', 'Unsupported bundle schema 2.0'],
  ['variants/schema-number', 'invalid-manifest', 'must be a string'],
  ['variants/core-missing', 'missing-core', 'edge_weights'],
] as const) {
  test(`${fx} is refused (${kind}) without an unverified option`, async ({ page }) => {
    await page.goto(APP)
    await openZip(page, fx)
    const err = page.locator('[data-testid=load-error]')
    await expect(err).toHaveAttribute('data-kind', kind)
    await expect(err).toContainText(text)
    await expect(err.locator('[data-testid=open-unverified]')).toHaveCount(0)
  })
}
