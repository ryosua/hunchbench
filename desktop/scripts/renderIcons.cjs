const { app, BrowserWindow } = require('electron')
const { readFileSync, writeFileSync } = require('node:fs')
const path = require('node:path')

const iconsDir = path.join(__dirname, '..', 'icons')
const icons = [
  ['icon.svg', 'icon.png'],
  ['icon-mac.svg', 'icon-mac.png'],
]
const size = 1024

const drawScript = (svg) => `new Promise((resolve, reject) => {
  const image = new Image()
  image.onload = () => {
    const canvas = document.createElement('canvas')
    canvas.width = ${size}
    canvas.height = ${size}
    canvas.getContext('2d').drawImage(image, 0, 0, ${size}, ${size})
    resolve(canvas.toDataURL('image/png'))
  }
  image.onerror = () => reject(new Error('Could not load the SVG'))
  image.src = 'data:image/svg+xml;base64,${svg}'
})`

app.on('window-all-closed', () => {})
app.whenReady().then(async () => {
  const window = new BrowserWindow({ show: false })
  await window.loadURL('about:blank')
  for (const [svgFile, pngFile] of icons) {
    const svg = readFileSync(path.join(iconsDir, svgFile), 'base64')
    const dataUrl = await window.webContents.executeJavaScript(drawScript(svg))
    writeFileSync(path.join(iconsDir, pngFile), Buffer.from(dataUrl.split(',')[1], 'base64'))
    console.log(`Wrote icons/${pngFile}`)
  }
  app.quit()
})
