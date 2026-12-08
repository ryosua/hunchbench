import { databasePath } from './config.js'
import { createPrismaClient } from './db/client.js'

export { BUSY_TIMEOUT_MS, createPrismaClient } from './db/client.js'

export const prisma = createPrismaClient(databasePath())
