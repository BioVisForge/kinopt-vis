import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { APP, PANEL_SECTIONS, goSection, openZip, renderSectionPanels, waitVerified, watchErrors, watchNetwork } from './helpers'

// Bundle schema 1.1 (KinOpt 0.12): names, conditional α, licences. The accessions of KinOpt's example start with Z9ZZ.
test('every panel of a 1.1 bundle draws, with gene symbols and no accession in any figure', async ({ page }) => {
  test.setTimeout(300_000)
  const errors = watchErrors(page)
  const net = watchNetwork(page)
  await page.goto(APP)
  await openZip(page, '1.1/limits')
  await waitVerified(page)
  const bad: string[] = []
  for (const s of PANEL_SECTIONS) {
    await goSection(page, s)
    for (const p of await renderSectionPanels(page)) {
      if (!p.available) bad.push(`${p.id}: ${p.text}`)
      const text = await page.locator(`[data-panel="${p.id}"]`).innerText()
      if (/Z9ZZ/.test(text)) bad.push(`${p.id}: ${/.{0,40}Z9ZZ.{0,20}/.exec(text)![0]}`)
    }
  }
  await openZip(page, '1.1/example')
  for (const s of ['whatif', 'compare']) {
    await goSection(page, s)
    if (s === 'compare') await expect(page.locator('[data-testid=compare-ready]')).toBeVisible({ timeout: 60_000 })
    const text = await page.locator('main').innerText()
    // the configuration table quotes KinOpt's settings as they are
    if (/Z9ZZ/.test(text)) bad.push(`${s}: ${/.{0,40}Z9ZZ.{0,20}/.exec(text)![0]}`)
  }
  expect(bad).toEqual([])
  expect(errors).toEqual([])
  expect(net).toEqual([])
})

test('the Overview names the licences, the conditional site and what was left out', async ({ page }) => {
  await page.goto(APP)
  await openZip(page, '1.1/limits')
  await waitVerified(page)
  await expect(page.locator('[data-testid=ov-licences]')).toContainText('CC-BY-NC-SA-4.0 (non-commercial use only, no redistribution)')
  await expect(page.locator('[data-testid=ov-no-redistribution]')).toBeVisible()
  await expect(page.locator('[data-testid=ov-caution]')).toContainText('SUB3 T_30')
  await expect(page.locator('[data-testid=ov-left-out]')).toContainText('QK: dropped from SUB3 T_30')
  await expect(page.locator('[data-testid=tile-objective]')).toContainText('loss version 2')
})

test('α export: † in the figure, ids, licence and note in the data', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto(APP + '#/weights')
  await openZip(page, '1.1/limits')
  await waitVerified(page)
  const card = page.locator('[data-panel="w-alpha-matrix"]')
  await card.scrollIntoViewIfNeeded()
  await expect(card.locator('.loading')).toHaveCount(0, { timeout: 30_000 })
  await expect(card.locator('figure').first()).toContainText('SUB3 T_30 †')
  await expect(card).toContainText('conditional α')
  const get = async (f: string) => {
    await card.locator('[data-testid=panel-menu]').click()
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), card.locator(`[data-testid=export-${f}]`).click()])
    return readFileSync((await dl.path())!).toString('utf8')
  }
  const csv = await get('csv')
  expect(csv).toContain('# network_licence: CC-BY-NC-SA-4.0')
  expect(csv).toMatch(/# note: .*do not allow redistribution/)
  expect(csv).toContain('Z9ZZS3-T-30-phospho')
  expect(csv.split('\n').filter((l) => !l.startsWith('#')).join()).not.toContain('†')
  const svg = await get('svg')
  expect(svg).toContain('†')
  expect(svg).toContain('CC-BY-NC-SA-4.0')
})

test('a 1.0 run with the weighted loss says: check this fit; compared with a 1.1 run it shows no objective difference', async ({ page }) => {
  await page.goto(APP)
  await openZip(page, 'synthetic')
  await waitVerified(page)
  await expect(page.locator('[data-testid=ov-caution]')).toContainText('Check this fit')
  await openZip(page, '1.1/example')
  await expect(page.locator('[data-testid=nav-compare]')).toBeVisible()
  await goSection(page, 'compare')
  await expect(page.locator('[data-testid=compare-ready]')).toBeVisible({ timeout: 60_000 })
  await expect(page.locator('[data-testid=compare-no-objective]')).toBeVisible()
  await expect(page.locator('[data-testid=compare-note]').filter({ hasText: 'UniProt accession' })).toBeVisible()
})
