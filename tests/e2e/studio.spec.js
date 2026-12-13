import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'

async function register(page) {
  await page.goto('/signin')
  await expect(page.getByText('Welcome back')).toBeVisible()
  for (const width of [1920, 1440, 1280, 1024, 768, 390]) {
    await page.setViewportSize({ width, height: 900 })
    await page.screenshot({
      path: 'test-results/screens/sign-in-' + width + '.png',
      fullPage: true,
    })
  }
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.getByText('Create an account').click()
  for (const width of [1920, 1440, 1280, 1024, 768, 390]) {
    await page.setViewportSize({ width, height: 900 })
    await page.screenshot({
      path: 'test-results/screens/register-' + width + '.png',
      fullPage: true,
    })
  }
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.getByLabel('Email').fill(randomUUID() + '@example.org')
  await page.getByLabel(/Password/).fill(randomUUID())
  await page
    .getByRole('button', { name: 'Create account', exact: true })
    .click()
  await expect(page.getByText('My projects')).toBeVisible()
}
for (const [seed, kind] of ['Renewals', 'Sales'].entries())
  test(kind, async ({ page, browser }) => {
    async function capture(stage) {
      for (const width of [1920, 1440, 1280, 1024, 768, 390]) {
        await page.setViewportSize({ width, height: 900 })
        await page.evaluate(async () => {
          await document.fonts.ready
          await new Promise((ok) =>
            requestAnimationFrame(() => requestAnimationFrame(ok)),
          )
        })
        const height = await page.evaluate(
          () => document.documentElement.scrollHeight,
        )
        await page.setViewportSize({ width, height })
        await page.evaluate(async () => {
          window.scrollTo(0, 0)
          await new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          )
        })
        await page.screenshot({
          path:
            'test-results/screens/' + kind + '-' + stage + '-' + width + '.png',
          animations: 'disabled',
        })
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width)
      }
      await page.setViewportSize({ width: 1280, height: 900 })
    }
    const click = (name) =>
      page.getByRole('button', { name, exact: true }).click()
    const next = () => page.getByRole('button', { name: /Next ·/ }).click()
    await register(page)
    await capture('projects')
    await page.getByLabel('Toggle theme').click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await capture('dark')
    await page.getByLabel('Toggle theme').click()
    await page.getByLabel('Mode', { exact: true }).selectOption('Advanced')
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'advanced')
    await page.getByLabel('Project name').fill('Studio ' + kind)
    await click('New project')
    await expect(page.getByText('Inspect data')).toBeVisible()
    await capture('upload')
    await page.locator('input[type=file]').setInputFiles({
      name: 'bad.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{'),
    })
    await click('Inspect data')
    await expect(page.getByRole('alert')).toBeVisible()
    await page.getByText('Try a sample instead').click()
    await click(kind + ' · ' + (seed + 1))
    await expect(page.getByText(/Quality ·/)).toBeVisible()
    await page.reload()
    await expect(page.getByText(/Quality ·/)).toBeVisible()
    await capture('understand')
    await page
      .locator('header')
      .getByText('Ask DataDoctor', { exact: true })
      .click()
    await page
      .getByLabel('Ask about this project')
      .fill('How should I treat missing values?')
    await click('Ask local assistant')
    await expect(page.getByText(/160 rows · 1 missing cells/)).toBeVisible({
      timeout: 40000,
    })
    await capture('assistant')
    await page
      .locator('header')
      .getByText('Ask DataDoctor', { exact: true })
      .click()
    await next()
    await click('Preview change')
    await expect(page.getByText('Approve change')).toBeVisible()
    await capture('approval')
    await click('Approve change')
    await click('Undo last change')
    await expect(page.getByText('Undo last change')).toHaveCount(0)
    await click('Add to selection')
    await click('Preview selected changes')
    await click('Apply selected changes')
    await expect(page.getByText('Undo last change')).toBeVisible()
    await page.getByText('Restore previous version').click()
    page.once('dialog', (dialog) => dialog.accept())
    await click('Original')
    await expect(page.getByText('Undo last change')).toHaveCount(0)
    await capture('clean')
    await next()
    await clickAdvanced()
    async function clickAdvanced() {
      await page.getByText('Find unusual rows and groups').click()
      await click('Isolation Forest')
      await expect(page.getByRole('status')).toContainText('flagged')
      await expect(page.locator('.recharts-surface').first()).toBeVisible()
    }
    await capture('explore')
    await click('Statistical tests')
    await click('Analyze columns')
    await expect(page.getByText('Pearson', { exact: true })).toBeVisible()
    await capture('statistics')
    await next()
    await click('Recommend models')
    await expect(page.getByText('Three starting points')).toBeVisible()
    await expect(page.getByText('Build stronger features.')).toBeVisible()
    await capture('models')
    if (seed === 0) {
      await click('Train selected models')
      await click('Cancel')
      await expect(
        page.getByRole('heading', { name: 'cancelled' }),
      ).toBeVisible()
      await page
        .getByRole('navigation')
        .getByText(/Select models/)
        .click()
      await click('Recommend models')
      await expect(page.getByText('Three starting points')).toBeVisible()
    }
    await click('Train selected models')
    await expect(page.getByText('Cancel')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'running' })).toBeVisible({
      timeout: 30000,
    })
    await capture('progress')
    await expect(page.getByText('Lock and test')).toBeVisible({
      timeout: 150000,
    })
    await capture('validation')
    await click('Lock and test')
    await expect(page.getByText(/Final test ·/)).toBeVisible({ timeout: 45000 })
    await capture('train')
    await click('Feature weights')
    await expect(
      page.getByText('Understand what drives predictions.'),
    ).toBeVisible()
    await capture('explain')
    await next()
    await click('Predict one')
    await expect(page.locator('tbody tr')).toHaveCount(1)
    await click('Batch prediction')
    await click('Predict batch')
    await expect(page.locator('tbody tr')).toHaveCount(2)
    await capture('predict')
    await next()
    const link = page.getByText('Download project.zip')
    await expect(link).toBeVisible()
    await capture('export')
    const download = page.waitForEvent('download')
    await link.click()
    expect(await (await download).failure()).toBeNull()
    const other = await browser.newPage({ baseURL: 'http://127.0.0.1:15174' })
    await register(other)
    const denied = await other.request.get(
      new URL(await link.getAttribute('href'), page.url()).href,
    )
    expect(denied.status()).toBe(404)
    await other.close()
    await page.getByRole('link', { name: '← Projects' }).click()
    await capture('all-projects')
    const finder = page.getByLabel('Search projects or files')
    await finder.fill('No such project')
    await expect(page.getByText('No matching projects.')).toBeVisible()
    await finder.fill(kind)
    await expect(
      page.getByRole('link', { name: 'Studio ' + kind, exact: true }),
    ).toBeVisible()
    await finder.clear()
    await page.getByRole('link', { name: 'Dataset library' }).click()
    await expect(page.getByText('Inspect', { exact: true })).toBeVisible()
    await capture('library')
    await page.getByRole('link', { name: 'Experiment history' }).click()
    await expect(page.getByText('Review', { exact: true })).toBeVisible()
    await page.getByRole('checkbox', { name: /Compare run/ }).check()
    await expect(page.getByText('Selected experiments')).toBeVisible()
    await capture('history')
    await page.getByRole('link', { name: 'Overview' }).click()
    await capture('overview')
    await page
      .getByRole('link', { name: 'Studio ' + kind, exact: true })
      .click()
    await expect(page.getByText('Download project.zip')).toBeVisible()
  })
