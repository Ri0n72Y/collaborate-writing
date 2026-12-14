import { expect, test, type Page } from '@playwright/test'

async function reachBoss(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: /火球/ }).click()
  await expect(page.getByRole('heading', {name: '棋盘远征'})).toBeVisible()
  // The southern and eastern edges avoid the roaming pack.
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight')
  await page.getByRole('button', {name:'返回棋盘'}).click()
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowUp')
}

test('a player can extract and start a new expedition with the other hero', async ({page}) => {
  await reachBoss(page)
  await page.getByRole('button', {name:/模拟胜利/}).click()
  await page.getByRole('button', {name:'确认撤离'}).click()
  await page.getByRole('button', {name:'重新选角'}).click()
  await page.getByRole('button', {name:/挥砍/}).click()
  await expect(page.getByText('击败右上角首领，开启撤离点')).toBeVisible()
})

test('live combat damages the boss and resumes after pausing', async ({ page }) => {
  await reachBoss(page)
  await page.getByRole('button', { name: '进入战斗' }).click()
  const hp = page.getByText(/首领\s+\d+\s*\/\s*1200/)
  await expect(hp).toBeVisible()
  await expect(hp).not.toHaveText(/1200\s*\//)
  await page.keyboard.press('Escape')
  await expect(page.getByText('战斗暂停')).toBeVisible()
  const paused = await hp.innerText()
  await page.getByRole('button', { name: '继续' }).click()
  await expect(hp).not.toHaveText(paused)
})
