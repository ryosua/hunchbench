import { ApolloServer } from '@apollo/server'
import { expressMiddleware } from '@as-integrations/express5'
import express from 'express'
import cors from 'cors'
import http from 'http'
import { readFileSync } from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

import { databasePath } from './config.js'
import { prisma } from './db.js'
import { prepareDatabase } from './db/prepare.js'
import { keyMetricResolvers } from './analytics/keyMetricResolvers.js'
import { analyticsResolvers } from './analytics/resolvers.js'
import { fivePmResolvers } from './fivePmResolvers.js'
import { parentPort } from './parentPort.js'
import { resolvers } from './resolvers.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const typeDefs = readFileSync(path.resolve(__dirname, './schema.graphql'), {
  encoding: 'utf-8',
})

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

async function startServer() {
  const file = databasePath()
  const migration = await prepareDatabase(file, prisma)
  if (migration.applied.length) {
    console.log(`Updated the database at ${file}: ${migration.applied.join(', ')}`)
  }
  if (migration.backup) {
    console.log(`Saved a copy of the database before the update at ${migration.backup}`)
  }

  const port = resolvePort()
  const app = express()
  const httpServer = http.createServer(app)

  const server = new ApolloServer({
    typeDefs,
    resolvers: [resolvers, analyticsResolvers, keyMetricResolvers, fivePmResolvers],
  })
  await server.start()

  app.use(cors())
  app.use(express.json({ limit: '2mb' }))
  app.use('/', expressMiddleware(server))

  const host = process.env.HOST ?? 'localhost'
  await new Promise<void>((resolve, reject) => {
    httpServer.listen(port, host, resolve).on('error', reject)
  })

  const address = httpServer.address()
  const listeningPort = typeof address === 'object' && address ? address.port : port
  parentPort?.postMessage({ type: 'ready', port: listeningPort })
  console.log(`🚀 Server ready at: http://${host}:${listeningPort}/`)
}

startServer().catch((error) => {
  console.error('Failed to start server:', error)
  parentPort?.postMessage({
    type: 'error',
    message: error instanceof Error ? error.message : String(error),
  })
  process.exit(1)
})
