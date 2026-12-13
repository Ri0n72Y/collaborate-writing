import { expect, test } from '@playwright/test'

test('starts the Cordis providers and mounts the Pixi canvas', async ({ page }) => {
  const pageErrors: string[] = []
  page.on('pageerror', error => pageErrors.push(error.message))

  await page.goto('/')

  await expect(page.locator('#startup-error')).toBeHidden()
  await expect(page.locator('#canvas-host canvas')).toHaveCount(1)
  await expect(page.locator('#gui-host')).toBeVisible()
  expect(pageErrors).toEqual([])
})
