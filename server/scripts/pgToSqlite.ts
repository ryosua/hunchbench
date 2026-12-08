import { PrismaPg } from '@prisma/adapter-pg'
import { existsSync, mkdirSync, renameSync } from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { databasePath, isPostgresUrl } from '../src/config.js'
import { createPrismaClient } from '../src/db/client.js'
import { SECRET_KEY_FILE, writeKeyFile } from '../src/analytics/secrets.js'
import { backupFileName } from '../src/db/backup.js'
import { migrateDatabase, migrationsDir, readMigrations } from '../src/db/migrate.js'
import { Prisma } from '../src/generated/prisma/client.js'
import { PrismaClient as PostgresClient } from './generated/postgres/client.js'

const { values } = parseArgs({
  options: {
    from: { type: 'string' },
    to: { type: 'string' },
    replace: { type: 'boolean', default: false },
    'write-key': { type: 'boolean', default: false },
  },
})

const envDatabaseUrl = process.env.DATABASE_URL
const oldPostgresUrl = envDatabaseUrl && isPostgresUrl(envDatabaseUrl) ? envDatabaseUrl : undefined
const from = values.from ?? process.env.POSTGRES_URL ?? oldPostgresUrl
if (!from) {
  console.error(
    'Usage: yarn migrate:pg-to-sqlite [--from <postgres url>] [--to <file>] [--replace] [--write-key]\n' +
      'Without --from it uses POSTGRES_URL, or DATABASE_URL from server/.env when it points at Postgres.\n' +
      'The default --to is the app database. --replace moves an existing file aside first.\n' +
      '--write-key saves CREDENTIALS_ENCRYPTION_KEY as secret.key next to it, so saved Sender.net tokens keep working.'
  )
  process.exit(1)
}
const to = path.resolve(
  values.to ??
    databasePath({ ...process.env, DATABASE_URL: oldPostgresUrl ? undefined : envDatabaseUrl })
)

const utcDate = (date: Date) =>
  new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))

const optionalUtcDate = (date: Date | null) => (date ? utcDate(date) : null)

const json = (value: Prisma.JsonValue) => value as Prisma.InputJsonValue

const nullableJson = (value: Prisma.JsonValue | null) =>
  value === null ? Prisma.DbNull : (value as Prisma.InputJsonValue)

const copyEncryptionKey = () => {
  const key = process.env.CREDENTIALS_ENCRYPTION_KEY
  const keyFile = path.join(path.dirname(to), SECRET_KEY_FILE)
  if (!key) {
    return
  }
  if (!values['write-key']) {
    console.log(
      `CREDENTIALS_ENCRYPTION_KEY is set. Run again with --write-key, or copy it into ${keyFile}, so saved Sender.net tokens keep working.`
    )
    return
  }
  if (existsSync(keyFile)) {
    console.log(`${keyFile} already exists, so it was left as it is.`)
    return
  }
  writeKeyFile(keyFile, key)
  console.log(`Saved CREDENTIALS_ENCRYPTION_KEY to ${keyFile}`)
}

const main = async () => {
  if (existsSync(to)) {
    if (!values.replace) {
      throw new Error(
        `${to} already exists. Pass --replace to move it aside, or --to a new file and open it with "Restore from backup…".`
      )
    }
    const aside = path.join(
      path.dirname(to),
      'backups',
      backupFileName(new Date(), 'before-pg-copy')
    )
    mkdirSync(path.dirname(aside), { recursive: true })
    renameSync(to, aside)
    for (const suffix of ['-wal', '-shm']) {
      if (existsSync(`${to}${suffix}`)) renameSync(`${to}${suffix}`, `${aside}${suffix}`)
    }
    console.log(`Moved the existing database to ${aside}`)
  }

  await migrateDatabase({
    file: to,
    migrations: readMigrations(migrationsDir()),
    backupDir: path.join(path.dirname(to), 'backups'),
  })

  const pg = new PostgresClient({ adapter: new PrismaPg({ connectionString: from }) })
  const sqlite = createPrismaClient(to)

  const tables = [
    {
      name: 'Idea',
      copy: async () => sqlite.idea.createMany({ data: await pg.idea.findMany() }),
      counts: () => Promise.all([pg.idea.count(), sqlite.idea.count()]),
    },
    {
      name: 'FivePmFramework',
      copy: async () =>
        sqlite.fivePmFramework.createMany({
          data: (await pg.fivePmFramework.findMany()).map((row) => ({
            ...row,
            answers: json(row.answers),
          })),
        }),
      counts: () => Promise.all([pg.fivePmFramework.count(), sqlite.fivePmFramework.count()]),
    },
    {
      name: 'Canvas',
      copy: async () => sqlite.canvas.createMany({ data: await pg.canvas.findMany() }),
      counts: () => Promise.all([pg.canvas.count(), sqlite.canvas.count()]),
    },
    {
      name: 'CanvasSection',
      copy: async () =>
        sqlite.canvasSection.createMany({ data: await pg.canvasSection.findMany() }),
      counts: () => Promise.all([pg.canvasSection.count(), sqlite.canvasSection.count()]),
    },
    {
      name: 'Assumption',
      copy: async () => sqlite.assumption.createMany({ data: await pg.assumption.findMany() }),
      counts: () => Promise.all([pg.assumption.count(), sqlite.assumption.count()]),
    },
    {
      name: 'TestCard',
      copy: async () =>
        sqlite.testCard.createMany({
          data: (await pg.testCard.findMany()).map((row) => ({
            ...row,
            dueDate: optionalUtcDate(row.dueDate),
          })),
        }),
      counts: () => Promise.all([pg.testCard.count(), sqlite.testCard.count()]),
    },
    {
      name: 'AssumptionNote',
      copy: async () =>
        sqlite.assumptionNote.createMany({ data: await pg.assumptionNote.findMany() }),
      counts: () => Promise.all([pg.assumptionNote.count(), sqlite.assumptionNote.count()]),
    },
    {
      name: 'Fact',
      copy: async () =>
        sqlite.fact.createMany({
          data: (await pg.fact.findMany()).map((row) => ({ ...row, sources: row.sources })),
        }),
      counts: () => Promise.all([pg.fact.count(), sqlite.fact.count()]),
    },
    {
      name: 'TestCardNote',
      copy: async () => sqlite.testCardNote.createMany({ data: await pg.testCardNote.findMany() }),
      counts: () => Promise.all([pg.testCardNote.count(), sqlite.testCardNote.count()]),
    },
    {
      name: 'Dashboard',
      copy: async () => sqlite.dashboard.createMany({ data: await pg.dashboard.findMany() }),
      counts: () => Promise.all([pg.dashboard.count(), sqlite.dashboard.count()]),
    },
    {
      name: 'AnalyticsConnection',
      copy: async () =>
        sqlite.analyticsConnection.createMany({
          data: (await pg.analyticsConnection.findMany()).map((row) => ({
            ...row,
            config: json(row.config),
          })),
        }),
      counts: () =>
        Promise.all([pg.analyticsConnection.count(), sqlite.analyticsConnection.count()]),
    },
    {
      name: 'DashboardWidget',
      copy: async () =>
        sqlite.dashboardWidget.createMany({
          data: (await pg.dashboardWidget.findMany()).map((row) => ({
            ...row,
            query: nullableJson(row.query),
            options: nullableJson(row.options),
          })),
        }),
      counts: () => Promise.all([pg.dashboardWidget.count(), sqlite.dashboardWidget.count()]),
    },
    {
      name: 'Evidence',
      copy: async () => sqlite.evidence.createMany({ data: await pg.evidence.findMany() }),
      counts: () => Promise.all([pg.evidence.count(), sqlite.evidence.count()]),
    },
    {
      name: 'AnalyticsEvidence',
      copy: async () =>
        sqlite.analyticsEvidence.createMany({
          data: (await pg.analyticsEvidence.findMany()).map((row) => ({
            ...row,
            query: json(row.query),
            rule: nullableJson(row.rule),
            startDate: utcDate(row.startDate),
            endDate: optionalUtcDate(row.endDate),
          })),
        }),
      counts: () => Promise.all([pg.analyticsEvidence.count(), sqlite.analyticsEvidence.count()]),
    },
    {
      name: 'AssumptionMetric',
      copy: async () =>
        sqlite.assumptionMetric.createMany({
          data: (await pg.assumptionMetric.findMany()).map((row) => ({
            ...row,
            query: json(row.query),
          })),
        }),
      counts: () => Promise.all([pg.assumptionMetric.count(), sqlite.assumptionMetric.count()]),
    },
  ]

  try {
    for (const table of tables) {
      await table.copy()
    }
    const rows = await Promise.all(
      tables.map(async (table) => {
        const [postgres, sqliteCount] = await table.counts()
        return { table: table.name, postgres, sqlite: sqliteCount }
      })
    )
    console.table(rows)
    const mismatched = rows.filter((row) => row.postgres !== row.sqlite)
    if (mismatched.length) {
      throw new Error(`Row counts differ for ${mismatched.map((row) => row.table).join(', ')}`)
    }
    console.log(`Copied everything into ${to}. The Postgres database was not changed.`)
    copyEncryptionKey()
  } finally {
    await Promise.all([pg.$disconnect(), sqlite.$disconnect()])
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
