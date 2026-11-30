import { test, expect } from '@playwright/test'
import { APP, openZip, waitVerified, watchErrors, watchNetwork } from './helpers'

test('what-if: baseline equals the bundle, an edge knockout matches KinOpt, the scenario is in the URL', async ({ page }) => {
  test.setTimeout(120_000)
  const errors = watchErrors(page)
  const net = watchNetwork(page)
  await page.goto(APP + '#/whatif?site=SUB1:S_10&kinase=ZK')
  await openZip(page, 'synthetic')
  await waitVerified(page)
  await expect(page.locator('[data-testid=whatif-check]')).toBeVisible({ timeout: 30_000 })
  // the engine reproduces Estimated to rounding
  expect(Number(await page.locator('[data-testid=whatif-check]').innerText())).toBeLessThan(1e-12)
  await page.selectOption('[data-testid=whatif-kind]', 'edge-ko')
  await page.click('[data-testid=whatif-add]')
  await expect(page.locator('[data-testid=whatif-edits]')).toContainText('knock out ZK → SUB1 S_10')
  await expect(page).toHaveURL(/wi=/)
  // ΔAUC of SUB1 S_10 = knockouts.delta_auc_abs of (SUB1 S_10, ZK) in the bundle: 0.10884…
  const row = page.locator('[data-testid=whatif-table] tr', { hasText: 'SUB1 S_10' })
  await expect(row).toContainText(/0\.10\d/)
  expect(await page.locator('[data-figure=whatif-site] svg path, [data-figure=whatif-site] svg circle').count()).toBeGreaterThan(3)
  // the scenario survives a reload (shareable link)
  const url = page.url()
  await page.goto(url)
  await openZip(page, 'synthetic')
  await waitVerified(page)
  await expect(page.locator('[data-testid=whatif-edits]')).toContainText('knock out ZK → SUB1 S_10')
  expect(errors).toEqual([])
  expect(net).toEqual([])
})
