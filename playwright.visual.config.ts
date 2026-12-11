import { defineVisualConfig } from 'visual-regression-workflow'

const PORT = 4173
const DB = '.visual/db/hunchbench.db'

export default defineVisualConfig({
  baseURL: `http://127.0.0.1:${PORT}`,
  webServer: {
    command: [
      'yarn build',
      'yarn --cwd server build',
      'rm -rf .visual/db && mkdir -p .visual/db',
      `HUNCHBENCH_DB=${DB} HUNCHBENCH_STATIC_DIR="$PWD/dist" HOST=127.0.0.1 PORT=${PORT} node server/dist/index.js`,
    ].join(' && '),
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: false,
    timeout: 180_000,
  },
})
