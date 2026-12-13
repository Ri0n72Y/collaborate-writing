import { expect, test } from '@playwright/test'

test('a player can extract and start a new expedition with the other hero', async ({page}) => {
  await page.goto('/')
  await page.getByRole('button', { name: /火球/ }).click()
  await expect(page.getByRole('heading', {name: '棋盘远征'})).toBeVisible()
  // The southern and eastern edges avoid the roaming pack.
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight')
  await page.getByRole('button', {name:'返回棋盘'}).click()
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowUp')
  await page.getByRole('button', {name:/模拟胜利/}).click()
  await page.getByRole('button', {name:'确认撤离'}).click()
  await page.getByRole('button', {name:'重新选角'}).click()
  await page.getByRole('button', {name:/挥砍/}).click()
  await expect(page.getByText('击败右上角首领，开启撤离点')).toBeVisible()
})
