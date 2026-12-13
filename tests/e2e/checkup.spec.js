import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
test('patient chart, navigation, upload, authentication and treatment links', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const click = (name) =>
    page.getByRole('button', { name, exact: true }).click()
  const rows = page.locator('.patient tbody tr')
  await expect(rows).toHaveCount(5)
  await expect(page.getByText(/Parquet · 250 MB/)).toBeVisible()
  async function shot(name, width) {
    await page.setViewportSize({ width, height: 900 })
    await page.evaluate(async () => {
      await document.fonts.ready
      window.scrollTo(0, 0)
    })
    const height = await page.evaluate(
      () => document.documentElement.scrollHeight,
    )
    await page.setViewportSize({ width, height: height + 200 })
    await page.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => r())),
        ),
    )
    await page.screenshot({
      clip: { x: 0, y: 0, width, height },
      path: 'docs/checkup/' + name + '-' + width + '.png',
      animations: 'disabled',
    })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width)
    if (width === 1440)
      console.log(
        await page
          .locator(
            '.coral-block,.slogan h1,.patient,.blue-block,.plan-block,.closing',
          )
          .evaluateAll((ns) =>
            ns.map((n) => [
              n.className,
              n.offsetTop,
              n.offsetWidth,
              n.offsetHeight,
            ]),
          ),
      )
  }
  for (const width of [1440, 1920, 1280, 1024, 768, 390])
    await shot('home', width)
  await click('After cleaning')
  await expect(rows).toHaveCount(4)
  await expect(rows.nth(1).locator('td').nth(1)).toHaveText('34')
  await expect(rows.nth(2).locator('td').nth(2)).toHaveText('Udupi')
  await expect(rows.nth(3).locator('td').nth(1)).toHaveText('41')
  await shot('treated', 1440)
  await click('Before')
  await expect(rows).toHaveCount(5)
  await page.setViewportSize({ width: 1440, height: 900 })
  await click('How it works')
  await expect(page.locator('#plan h2')).toBeInViewport()
  await click('Upload your table')
  await expect(page.locator('.drop')).toBeInViewport()
  await click('Check my table ↓')
  await expect(page.locator('.drop')).toBeInViewport()
  await click('Upload')
  await expect(page.locator('.drop')).toBeInViewport()
  await expect(page.locator('.plan-item button').nth(1)).toHaveAttribute(
    'aria-disabled',
    'true',
  )
  const dataTransfer = await page.evaluateHandle(() => {
    const dt = new DataTransfer()
    dt.items.add(
      new File(['visits,region\n3,West\n4,East\n'], 'clinic.csv', {
        type: 'text/csv',
      }),
    )
    return dt
  })
  await page.locator('.drop').dispatchEvent('drop', { dataTransfer })
  await expect(page.getByText('Ready to inspect')).toBeVisible()
  await click('Inspect data')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByText('Create an account').click()
  await page.getByLabel('Email').fill(randomUUID() + '@example.org')
  await page.getByLabel(/Password/).fill(randomUUID())
  await click('Create account')
  await expect(page.getByText(/Quality ·/)).toBeVisible()
  await page.goto('/')
  await expect(page.getByText(/Open clinic/)).toBeVisible()
  await shot('signed', 1440)
  await page.locator('.plan-item button').nth(2).click()
  await expect(page.getByText('Time for a little treatment.')).toBeVisible()
  await page.goto('/')
  await click('Try a sample instead')
  await click('Renewals · 1')
  await expect(page.getByText(/Quality ·/)).toBeVisible()
  await page.goto('/')
  await click('Sign out')
  await page.goto('/signin')
  const account = randomUUID() + '@example.org'
  const secret = randomUUID()
  await page.getByText('Create an account').click()
  await page.getByLabel('Email').fill(account)
  await page.getByLabel(/Password/).fill(secret)
  await click('Create account')
  await expect(page.getByText('My projects')).toBeVisible()
  await page.goto('/')
  await click('Sign out')
  await click('Sign in')
  await page.getByLabel('Email').fill(account)
  await page.getByLabel(/Password/).fill(secret)
  await click('Sign in')
  await expect(page.getByText('My projects')).toBeVisible()
  await page.context().clearCookies()
  await page.getByLabel('Project name').fill('Expired')
  await click('New project')
  await expect(page.getByText('Welcome back')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()

  await page.setViewportSize({ width: 2880, height: 3200 })
  await page.setContent(
    '<body style="margin:0"><main style="display:flex">' +
      ['reference', 'signed-1440']
        .map(
          (n) =>
            '<div style="width:1440px;font:bold 26px/64px Arial;text-align:center">' +
            (n === 'reference' ? 'PDF reference' : 'React · signed in') +
            '<img style="display:block;width:100%" src="data:image/png;base64,' +
            readFileSync('docs/checkup/' + n + '.png').toString('base64') +
            '"/></div>',
        )
        .join('') +
      '</main></body>',
  )
  await page.locator('main').screenshot({ path: 'docs/checkup/comparison.png' })
})
