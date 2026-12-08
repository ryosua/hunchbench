import { makeExecutableSchema } from '@graphql-tools/schema'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { keyMetricResolvers } from './analytics/keyMetricResolvers.js'
import { analyticsResolvers } from './analytics/resolvers.js'
import { fivePmResolvers } from './fivePmResolvers.js'
import { resolvers as coreResolvers } from './resolvers.js'
import { settingsResolvers } from './settingsResolvers.js'

const moduleDir = path.dirname(fileURLToPath(import.meta.url))

export const typeDefs = readFileSync(path.resolve(moduleDir, './schema.graphql'), {
  encoding: 'utf-8',
})

export const resolvers = [
  coreResolvers,
  analyticsResolvers,
  keyMetricResolvers,
  fivePmResolvers,
  settingsResolvers,
]

export const buildSchema = () => makeExecutableSchema({ typeDefs, resolvers })
