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
  const hp = page.getByText(/首领\s+\d+\s*\/\s*\d+/)
  await expect.poll(async () => {
    const [current, max] = (await hp.innerText()).match(/\d+/g)!.map(Number)
    return current < max
  }).toBe(true)
  await page.keyboard.press('Escape')
  await expect(page.getByText('战斗暂停')).toBeVisible()
  await expect(page.getByText('弹体存续')).toBeVisible()
  const paused = await hp.innerText()
  await page.getByRole('button', { name: '继续' }).click()
  await expect(hp).not.toHaveText(paused)
})

test('branch cards explain the choice and the next battle uses the chosen weapon', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /挥砍/ }).click()
  // Intercept the patrol, then return to its respawn tile twice.
  const encounter = async (steps: string) => {
    for (const key of steps) await page.keyboard.press(key)
  }
  for (const steps of ['dddwwww','adadad','adadad']) {
    await encounter(steps)
    await page.getByRole('button', { name: /模拟胜利/ }).click()
  }
  await expect(page.getByRole('button', { name: /选择双剑/ })).toContainText('乱斩')
  await page.getByRole('button', { name: /选择巨剑/ }).click()
  await encounter('adadad')
  await page.getByRole('button', { name: '进入战斗' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: /巨剑/ })).toBeVisible()
  await expect(page.getByText('100°')).toBeVisible()
})
