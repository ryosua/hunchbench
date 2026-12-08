import { build, context } from 'esbuild'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const desktopDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

export const mainBuildOptions = {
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
}

export const watchMain = (onRebuild) =>
  context({
    ...mainBuildOptions,
    plugins: [
      {
        name: 'restart-electron',
        setup: (pluginBuild) =>
          pluginBuild.onEnd((result) => {
            if (!result.errors.length) onRebuild()
          }),
      },
    ],
  }).then((buildContext) => buildContext.watch())

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await build(mainBuildOptions)
}
