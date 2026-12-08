import { PrismaLibSql } from '@prisma/adapter-libsql'
import { BUSY_TIMEOUT_MS, databaseUrl } from '../config.js'
import { PrismaClient } from '../generated/prisma/client.js'

export { BUSY_TIMEOUT_MS }

export const createPrismaClient = (file: string) =>
  new PrismaClient({
    adapter: new PrismaLibSql({ url: databaseUrl(file), timeout: BUSY_TIMEOUT_MS }),
  })
