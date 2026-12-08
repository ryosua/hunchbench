import path from 'node:path'
import type { PrismaClient } from '../generated/prisma/client.js'
import { migrateDatabase, migrationsDir, readMigrations } from './migrate.js'
import { seedDefaultIdea } from './seed.js'

export const prepareDatabase = async (file: string, prisma: PrismaClient) => {
  const result = await migrateDatabase({
    file,
    migrations: readMigrations(migrationsDir()),
    backupDir: path.join(path.dirname(file), 'backups'),
  })
  if (result.fresh) {
    await seedDefaultIdea(prisma)
  }
  return result
}
