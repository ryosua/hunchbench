import { ApolloServer } from '@apollo/server'
import { expressMiddleware } from '@as-integrations/express5'
import express from 'express'
import cors from 'cors'
import http from 'http'
import { readFileSync } from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

import { keyMetricResolvers } from './analytics/keyMetricResolvers.js'
import { analyticsResolvers } from './analytics/resolvers.js'
import { fivePmResolvers } from './fivePmResolvers.js'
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

  await new Promise<void>((resolve, reject) => {
    httpServer.listen(port, resolve).on('error', reject)
  })

  console.log(`🚀 Server ready at: http://localhost:${port}/`)
}

startServer().catch((error) => {
  console.error('Failed to start server:', error)
  process.exit(1)
})
