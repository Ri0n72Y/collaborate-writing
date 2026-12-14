const { _electron } = require('@playwright/test')
const path = require('node:path')

async function smoke() {
  const app = await _electron.launch({
    executablePath: path.resolve(__dirname, '../release/win-unpacked/Expedition.exe'),
    args: ['--enable-unsafe-swiftshader']
  })
  try {
    const page = await app.firstWindow()
    page.setDefaultTimeout(20000)
    page.on('pageerror', console.error)
    await page.context().setOffline(true)
    await page.reload()
    await page.getByRole('button', { name: /火球/ }).click()
    await page.getByRole('heading', { name: '棋盘远征' }).waitFor()
    await page.locator('canvas').first().waitFor()
    console.log('Offline board loaded')
  } finally {
    await app.close()
  }
}
smoke().catch(error => { console.error(error); process.exitCode = 1 })
