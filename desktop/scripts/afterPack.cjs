const { cpSync } = require('node:fs')
const path = require('node:path')

const resourcesDir = (context) =>
  context.electronPlatformName === 'darwin'
    ? path.join(
        context.appOutDir,
        `${context.packager.appInfo.productFilename}.app`,
        'Contents',
        'Resources'
      )
    : path.join(context.appOutDir, 'resources')

exports.default = async (context) => {
  cpSync(
    path.join(__dirname, '..', 'build', 'server', 'node_modules'),
    path.join(resourcesDir(context), 'server', 'node_modules'),
    { recursive: true }
  )
}
