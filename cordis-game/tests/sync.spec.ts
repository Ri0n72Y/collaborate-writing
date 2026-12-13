import { test, expect } from '@playwright/test'

test('shared state supports Canvas input and React controls', async ({ page }) => {
  await page.goto('/')
  const slider = page.getByRole('slider')
  await expect(slider).toHaveValue('50')
  const canvas = page.locator('#canvas-host canvas')
  await expect(canvas).toBeVisible()
  const box = await canvas.boundingBox()
  if (!box) throw new Error('Missing canvas bounds')
  await canvas.click({ position: { x: box.width * .75, y: box.height * .6 } })
  await expect(slider).toHaveValue('75')
  await page.getByRole('button', { name: '复位' }).click()
  await expect(slider).toHaveValue('50')
  await expect(page.locator('#startup-error')).toBeHidden()
})
