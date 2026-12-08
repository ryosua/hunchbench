import http from 'node:http'
import { serverKey } from './analytics/secrets.js'
import { createApp, GRAPHQL_PATH } from './app.js'
import { databasePath } from './config.js'
import { prisma } from './db.js'
import { prepareDatabase } from './db/prepare.js'
import { registerParentCommands } from './parentCommands.js'
import { parentPort } from './parentPort.js'

const resolvePort = () => {
  if (!process.env.PORT) {
    return 4000
  }

  const envPort = parseInt(process.env.PORT, 10)

  if (isNaN(envPort)) {
    console.error(`Invalid PORT environment variable: ${process.env.PORT}. Using default 4000.`)
    return 4000
  }

  return envPort
}

const startServer = async () => {
  const file = databasePath()
  const migration = await prepareDatabase(file, prisma)
  if (migration.applied.length) {
    console.log(`Updated the database at ${file}: ${migration.applied.join(', ')}`)
  }
  if (migration.backup) {
    console.log(`Saved a copy of the database before the update at ${migration.backup}`)
  }

  serverKey()

  const { app } = await createApp({
    staticDir: process.env.HUNCHBENCH_STATIC_DIR,
    apiToken: process.env.HUNCHBENCH_API_TOKEN,
  })
  const httpServer = http.createServer(app)
  const host = process.env.HOST ?? 'localhost'
  await new Promise<void>((resolve, reject) => {
    httpServer.listen(resolvePort(), host, resolve).on('error', reject)
  })

  const address = httpServer.address()
  const port = typeof address === 'object' && address ? address.port : resolvePort()
  registerParentCommands(file)
  parentPort?.postMessage({ type: 'ready', port })
  console.log(`🚀 Server ready at: http://${host}:${port}${GRAPHQL_PATH}`)
}

startServer().catch((error) => {
  console.error('Failed to start server:', error)
  parentPort?.postMessage({
    type: 'error',
    message: error instanceof Error ? error.message : String(error),
  })
  process.exit(1)
})
