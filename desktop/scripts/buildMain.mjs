import { build } from 'esbuild'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const desktopDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

await build({
  entryPoints: {
    main: path.join(desktopDir, 'src/main.ts'),
    preload: path.join(desktopDir, 'src/preload.ts'),
  },
  outdir: path.join(desktopDir, 'build/main'),
  outExtension: { '.js': '.cjs' },
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  external: ['electron'],
  logLevel: 'info',
})
