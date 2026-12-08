import 'dotenv/config'
import { defineConfig } from 'prisma/config'
import { databasePath, databaseUrl } from './src/config.ts'

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'node --loader ts-node/esm scripts/db.ts seed',
  },
  datasource: {
    url: databaseUrl(databasePath()),
  },
})
