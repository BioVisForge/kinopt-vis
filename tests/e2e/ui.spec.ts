import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { APP, openZip, waitVerified, goSection, renderSectionPanels, PANEL_SECTIONS, watchErrors } from './helpers'

// Adapted from phoskintime-vis tests/e2e/ui.spec.ts (see NOTICE).
test('navigation by section, sidebar counts and current page', async ({ page }) => {
  await page.goto(APP)
  await openZip(page, 'synthetic')
  await waitVerified(page)
  await page.click('[data-testid=nav-diag]')
  await expect(page).toHaveURL(/#\/diag/)
  await expect(page.locator('main h1')).toHaveText('Diagnostics')
  await expect(page.locator('[data-testid=nav-diag]')).toHaveAttribute('aria-current', 'page')
  await expect(page.locator('[data-panel="diag-constraints"]')).toBeVisible()
})

test('command palette jumps to a panel and runs actions (Ctrl+K)', async ({ page }) => {
  await page.goto(APP)
  await openZip(page, 'synthetic')
  await waitVerified(page)
  await page.keyboard.press('Control+k')
  await expect(page.locator('[data-testid=palette]')).toBeVisible()
  await page.fill('[data-testid=palette-input]', 'constraint checks')
  await expect(page.locator('[data-testid=palette] [role=option][aria-selected=true]')).toContainText('Constraint checks')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#\/diag\/diag-constraints/)
  await expect(page.locator('[data-testid=palette]')).toBeHidden()
  await page.keyboard.press('Control+k')
  await expect(page.locator('[data-testid=palette]')).toBeVisible()
  await page.fill('[data-testid=palette-input]', 'dark theme')
  // wait for the filtered list: Enter runs the selected (top) result
  await expect(page.locator('[data-testid=palette] [role=option][aria-selected=true]')).toContainText('dark theme')
  await page.keyboard.press('Enter')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

test('deep link restores section and global context; the site selector updates the URL', async ({ page }) => {
  const errors = watchErrors(page)
  await page.goto(APP + '#/fit?site=SUB3:T_30&kinase=MK')
  await openZip(page, 'synthetic')
  await waitVerified(page)
  await expect(page.locator('main h1')).toHaveText('Fit quality')
  await expect(page.locator('[data-testid=ctx-current]')).toHaveText('SUB3 T_30')
  await expect(page.locator('[data-testid=ctx-kinase]')).toHaveValue('MK')
  await page.fill('[data-testid=ctx-site]', 'SUB1')
  await page.keyboard.press('Enter')
  await expect(page.locator('[data-testid=ctx-current]')).toHaveText('SUB1 S_10')
  await expect(page).toHaveURL(/site=SUB1%3AS_10|site=SUB1:S_10/)
  expect(errors).toEqual([])
})

test('theme toggle switches and persists', async ({ page }) => {
  await page.goto(APP)
  await page.click('[data-testid=theme-toggle]')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
  expect(bg).not.toBe('rgb(0, 0, 0)')
})

for (const theme of ['light', 'dark'] as const) {
  test(`axe: no serious or critical violations on any section (${theme})`, async ({ page, browserName }) => {
    test.setTimeout(240_000)
    // Playwright's Firefox segfaults when axe-core reads ariaLabelledByElements (see phoskintime-vis decision 0004).
    if (browserName === 'firefox') await page.addInitScript(() => delete (Element.prototype as any).ariaLabelledByElements)
    await page.goto(APP)
    await page.evaluate((t) => localStorage.setItem('kov.theme', t), theme)
    await page.reload()
    await openZip(page, 'synthetic', 'synthetic-clip')
    await waitVerified(page)
    for (const s of ['overview', ...PANEL_SECTIONS, 'compare', 'whatif']) {
      await goSection(page, s)
      if (s === 'compare') await expect(page.locator('[data-testid=compare-ready]')).toBeVisible({ timeout: 60_000 })
      else if (s === 'whatif') await expect(page.locator('[data-testid=whatif-check]')).toBeVisible({ timeout: 60_000 })
      else if (s !== 'overview') await renderSectionPanels(page)
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).exclude('.svelteplot svg').analyze()
      const bad = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
      expect(bad.map((v) => `${s}: ${v.id} (${v.nodes.length}) ${v.nodes[0]?.target}`)).toEqual([])
    }
  })
}
// The CI flake, made deterministic: run a command (closes the palette, queues its close event), then press Ctrl+K
// before that event is dispatched.
test('Ctrl+K right after running a command reopens the palette', async ({ page }) => {
  await page.goto(APP)
  await openZip(page, 'synthetic')
  await waitVerified(page)
  await page.keyboard.press('Control+k')
  await page.fill('[data-testid=palette-input]', 'constraint checks')
  await expect(page.locator('[data-testid=palette] [role=option][aria-selected=true]')).toContainText('Constraint checks')
  await page.evaluate(async () => {
    const input = document.querySelector('[data-testid=palette-input]')!
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await new Promise((r) => queueMicrotask(() => r(null)))
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }))
  })
  await page.waitForTimeout(300)
  await expect(page.locator('[data-testid=palette]')).toBeVisible()
})
