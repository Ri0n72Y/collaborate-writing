const { app, BrowserWindow, net, protocol } = require('electron')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

protocol.registerSchemesAsPrivileged([{
  scheme: 'expedition', privileges: { standard: true, secure: true, supportFetchAPI: true }
}])

app.whenReady().then(() => {
  const root = path.join(process.resourcesPath, 'game')
  protocol.handle('expedition', request => {
    const url = new URL(request.url)
    const file = path.resolve(root, '.' + decodeURIComponent(url.pathname))
    if (url.host !== 'local' || !file.startsWith(root + path.sep)) {
      return new Response(null, { status: 403 })
    }
    return net.fetch(pathToFileURL(file).href)
  })
  const win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 900, minHeight: 680,
    backgroundColor: '#111827', autoHideMenuBar: true,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false }
  })
  win.removeMenu()
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', event => event.preventDefault())
  return win.loadURL('expedition://local/index.html')
}).catch(error => {
  console.error(error)
  app.exit(1)
})
app.on('window-all-closed', () => app.quit())
