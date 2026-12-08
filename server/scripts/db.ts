import { existsSync } from 'node:fs'
import path from 'node:path'
import { backupsDir, databasePath } from '../src/config.js'
import { createPrismaClient } from '../src/db.js'
import { backupDatabase, restoreDatabase } from '../src/db/backup.js'
import { openDatabase } from '../src/db/migrate.js'
import { prepareDatabase } from '../src/db/prepare.js'
import { seedDefaultIdea } from '../src/db/seed.js'

const file = databasePath()

const backup = async (label?: string) => {
  if (!existsSync(file)) {
    console.log(`No database at ${file} yet, so there is nothing to back up.`)
    return null
  }
  const client = openDatabase(file)
  try {
    const destination = await backupDatabase(client, backupsDir(), label)
    console.log(`Backed up ${file} to ${destination}`)
    return destination
  } finally {
    client.close()
  }
}

const restore = async (source: string | undefined) => {
  if (!source) {
    throw new Error('Usage: yarn db:restore <backup file>')
  }
  const backupFile = path.resolve(source)
  if (!existsSync(backupFile)) {
    throw new Error(`Backup file not found: ${backupFile}`)
  }
  await backup('before-restore')
  const client = openDatabase(file)
  try {
    await restoreDatabase(client, backupFile)
  } finally {
    client.close()
  }
  console.log(`Restored ${file} from ${backupFile}`)
}

const migrate = async () => {
  const prisma = createPrismaClient(file)
  try {
    const result = await prepareDatabase(file, prisma)
    console.log(
      result.applied.length
        ? `Applied ${result.applied.join(', ')} to ${file}`
        : `${file} is up to date`
    )
    if (result.backup) {
      console.log(`Saved a copy of the database before the update at ${result.backup}`)
    }
  } finally {
    await prisma.$disconnect()
  }
}

const seed = async () => {
  const prisma = createPrismaClient(file)
  try {
    const canvas = await seedDefaultIdea(prisma)
    console.log(`Seeded the default idea (canvas ${canvas.id}) in ${file}`)
  } finally {
    await prisma.$disconnect()
  }
}

const commands: Record<string, (argument?: string) => Promise<unknown>> = {
  backup: () => backup(),
  restore,
  migrate,
  seed,
}

const [command, argument] = process.argv.slice(2)
const run = commands[command ?? '']

if (!run) {
  console.error(`Usage: db.ts <${Object.keys(commands).join('|')}>`)
  process.exit(1)
}

run(argument).catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
