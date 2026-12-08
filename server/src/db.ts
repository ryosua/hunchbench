import { PrismaLibSql } from '@prisma/adapter-libsql'
import { databasePath, databaseUrl } from './config.js'
import { PrismaClient } from './generated/prisma/client.js'

export const BUSY_TIMEOUT_MS = 5000

export const createPrismaClient = (file: string) =>
  new PrismaClient({
    adapter: new PrismaLibSql({ url: databaseUrl(file), timeout: BUSY_TIMEOUT_MS }),
  })

export const prisma = createPrismaClient(databasePath())
