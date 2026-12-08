const { execFileSync } = require('node:child_process')
const { cpSync } = require('node:fs')
const path = require('node:path')

const isMac = (context) => context.electronPlatformName === 'darwin'

const appBundle = (context) =>
  path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`)

const resourcesDir = (context) =>
  isMac(context)
    ? path.join(appBundle(context), 'Contents', 'Resources')
    : path.join(context.appOutDir, 'resources')

const isNotBinLinks = (source) => path.basename(source) !== '.bin'

const signAdHoc = (app) => {
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', app], { stdio: 'inherit' })
  execFileSync('codesign', ['--verify', '--deep', '--strict', app], { stdio: 'inherit' })
}

exports.default = async (context) => {
  cpSync(
    path.join(__dirname, '..', 'build', 'server', 'node_modules'),
    path.join(resourcesDir(context), 'server', 'node_modules'),
    { recursive: true, filter: isNotBinLinks }
  )
  if (isMac(context)) {
    signAdHoc(appBundle(context))
  }
}
