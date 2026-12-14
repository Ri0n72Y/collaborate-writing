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
function checkPortable() {
  const { execFileSync } = require('node:child_process')
  execFileSync('pwsh', ['-NoProfile', '-Command', `
    $ErrorActionPreference = 'Stop'
    $launcher = Start-Process -FilePath './release/Expedition-Windows-x64.exe' -PassThru
    try {
      for ($i = 0; $i -lt 60; $i++) {
        Start-Sleep -Seconds 1
        $game = Get-Process -Name Expedition -ErrorAction SilentlyContinue |
          Where-Object { $_.MainWindowTitle -eq '空洞远征' -and $_.StartTime -ge $launcher.StartTime }
        if ($game) {
          $game.CloseMainWindow() | Out-Null
          Write-Output 'Portable game window opened'
          return
        }
        if ($launcher.HasExited) { break }
      }
      throw 'Portable game window did not open'
    } finally {
      if (!$launcher.WaitForExit(5000)) { $launcher.Kill($true) }
    }
  `], { stdio: 'inherit' })
}

smoke().then(checkPortable).catch(error => { console.error(error); process.exitCode = 1 })
