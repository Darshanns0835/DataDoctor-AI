import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
test('upload and cleaning alignment', async ({ page }) => {
  page.on('pageerror', (error) => console.error(error))
  await page.goto('/signin')
  await page.getByText('Create an account').click()
  await page.getByLabel('Email').fill(randomUUID() + '@example.org')
  await page.getByLabel(/Password/).fill(randomUUID())
  const click = (name) =>
    page.getByRole('button', { name, exact: true }).click()
  await click('Create account')
  await expect(page.getByText('My projects')).toBeVisible()
  await page.getByLabel('Project name').fill('Customer retention')
  await click('New project')
  await expect(page.getByText('Before you upload')).toBeVisible()
  async function capture(name) {
    for (const theme of ['light', 'dark']) {
      if ((await page.locator('html').getAttribute('data-theme')) !== theme)
        await page.getByLabel('Toggle theme').click()
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      for (const width of [1920, 1440, 1280, 1024, 768, 390]) {
        await page.setViewportSize({ width, height: 900 })
        await page.evaluate(async () => {
          await document.fonts.ready
          window.scrollTo(0, 0)
        })
        for (let i = 0; i < 2; i++)
          await page.setViewportSize({
            width,
            height: await page.evaluate(
              () => document.documentElement.scrollHeight,
            ),
          })
        await page.evaluate(async () => {
          window.scrollTo(0, 0)
          await new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          )
        })
        await page.screenshot({
          path: 'docs/alignment/' + name + '-' + theme + '-' + width + '.png',
          animations: 'disabled',
        })
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width)
        if (name === 'preview') {
          const footer = page.locator('.action-footer')
          if (width === 390 || width === 1440)
            await footer.screenshot({
              path: 'docs/alignment/footer-' + theme + '-' + width + '.png',
            })
          const [reject, approve] = await footer
            .locator('button')
            .evaluateAll((nodes) =>
              nodes.map((n) => n.getBoundingClientRect().toJSON()),
            )
          expect(approve.height).toBe(reject.height)
          if (width >= 768) {
            expect(approve.top).toBe(reject.top)
            expect(approve.left - reject.right).toBeLessThanOrEqual(12)
          } else {
            expect(approve.left).toBe(reject.left)
            expect(approve.top).toBeGreaterThanOrEqual(reject.bottom)
          }
          expect(
            await page
              .locator('.preview-scroll')
              .evaluate(
                (el) =>
                  el.clientHeight <= 390 &&
                  el.querySelector('table').clientWidth >= el.clientWidth,
              ),
          ).toBeTruthy()
        }
      }
    }
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.getByLabel('Toggle theme').click()
  }
  await expect(page.locator('.upload-help')).not.toHaveAttribute('open', '')
  await page.getByText('Before you upload').click()
  await expect(page.locator('.example')).toHaveCSS('transform', 'none')
  await capture('upload')
  const csv =
    'income,visits,region\n' +
    Array.from({ length: 250 }, (_, i) =>
      [i < 101 ? '' : i * 20, i, i % 2 ? 'North' : 'South'].join(','),
    ).join('\n')
  await page.locator('input[type=file]').setInputFiles({
    name: 'customers.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(csv),
  })
  await expect(page.getByText('Ready to inspect')).toBeVisible()
  await capture('selected')
  await click('Inspect data')
  await page.getByRole('button', { name: /Next · Clean/ }).click()
  await capture('recommendations')
  const url = '/api/projects/' + new URL(page.url()).pathname.split('/')[1]
  const state = async () => await (await page.request.get(url)).json()
  const before = await state()
  await click('Preview change')
  await expect(page.getByText('101 rows will be affected.')).toBeVisible()
  await expect(page.locator('.preview-scroll tbody tr')).toHaveCount(10)
  await capture('preview')
  await expect(page.locator('.preview-scroll td').first()).toHaveText('1')
  await click('Next changes')
  await expect(page.locator('.preview-scroll td').first()).toHaveText('11')
  for (const count of [25, 50]) {
    await page.getByLabel('Rows per page').selectOption(String(count))
    await expect(page.locator('.preview-scroll tbody tr')).toHaveCount(count)
  }
  await click('Next changes')
  await expect(page.locator('.preview-scroll td').first()).toHaveText('51')
  await click('Next changes')
  await expect(page.locator('.preview-scroll tbody tr')).toHaveCount(1)
  await expect(page.locator('.preview-scroll td').first()).toHaveText('101')
  expect(await state()).toEqual(before)
  await click('Reject')
  await expect(page.locator('.change-preview')).toHaveCount(0)
  expect(await state()).toEqual(before)
  await click('Preview mean')
  const approve = page.locator('.action-footer button').last()
  await expect(approve).toBeEnabled()
  let writes = 0
  page.on('request', (req) => {
    if (req.url().endsWith('/clean') && req.postDataJSON().mode === 'approve')
      writes++
  })
  await approve.evaluate((el) => {
    el.click()
    el.click()
  })
  await expect(page.getByText(/Changes approved/)).toBeVisible()
  expect(writes).toBe(1)
  const after = await state()
  expect(after.__v).toBe(before.__v + 1)
  expect(after.state.summary.missing).toBe(0)
  const csrf = (await (await page.request.get('/api/session')).json()).csrf
  const stale = await page.request.post(url + '/clean', {
    headers: { origin: new URL(page.url()).origin, 'x-csrf': csrf },
    data: {
      revision: before.__v,
      mode: 'approve',
      change: { column: 'income', method: 'mean' },
    },
  })
  expect(stale.status()).toBe(409)
  await click('Undo last change')
  await expect(page.getByText(/Last change undone/)).toBeVisible()
  expect((await state()).state.summary).toEqual(before.state.summary)
  await page.getByRole('button', { name: 'Settings' }).click()
  await expect(page.getByText('Service health')).toBeVisible()
  await page.screenshot({ path: 'docs/alignment/settings.png' })
  await click('Close panel')
  await page.getByRole('link', { name: '← Projects' }).click()
  await click('Delete Customer retention')
  await expect(
    page.getByRole('dialog').getByText('Delete permanently'),
  ).toBeDisabled()
  await click('Cancel')
  await expect(
    page.getByRole('link', { name: 'Customer retention', exact: true }),
  ).toBeVisible()
})
