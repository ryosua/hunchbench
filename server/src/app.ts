import { ApolloServer } from '@apollo/server'
import { ApolloServerPluginLandingPageDisabled } from '@apollo/server/plugin/disabled'
import { expressMiddleware } from '@as-integrations/express5'
import express, { type RequestHandler } from 'express'
import { timingSafeEqual } from 'node:crypto'
import { createErrorFormatter } from './errors.js'
import { buildSchema } from './schema.js'

export const GRAPHQL_PATH = '/graphql'
export const TOKEN_HEADER = 'x-hunchbench-token'

export type AppOptions = {
  staticDir?: string
  apiToken?: string
}

const sameText = (a: string, b: string) => {
  const left = Buffer.from(a)
  const right = Buffer.from(b)
  return left.length === right.length && timingSafeEqual(left, right)
}

export const requireToken =
  (token: string): RequestHandler =>
  (request, response, next) => {
    if (sameText(request.get(TOKEN_HEADER) ?? '', token)) {
      next()
      return
    }
    response.status(401).json({ errors: [{ message: 'Missing or wrong API token' }] })
  }

const serveApp = (staticDir: string): RequestHandler[] => [
  express.static(staticDir, { index: false }),
  (request, response, next) => {
    if (request.method !== 'GET' || request.path.startsWith(GRAPHQL_PATH)) {
      next()
      return
    }
    response.sendFile('index.html', { root: staticDir })
  },
]

export const createApp = async ({ staticDir, apiToken }: AppOptions = {}) => {
  const server = new ApolloServer({
    schema: buildSchema(),
    formatError: createErrorFormatter(),
    includeStacktraceInErrorResponses: false,
    plugins: staticDir ? [ApolloServerPluginLandingPageDisabled()] : [],
  })
  await server.start()

  const app = express()
  app.disable('x-powered-by')
  app.use(
    GRAPHQL_PATH,
    ...(apiToken ? [requireToken(apiToken)] : []),
    express.json({ limit: '2mb' }),
    expressMiddleware(server)
  )
  if (staticDir) {
    app.use(...serveApp(staticDir))
  }

  return { app, stop: () => server.stop() }
}
