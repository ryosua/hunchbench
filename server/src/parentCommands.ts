import { backupDatabaseTo, restoreDatabase } from './db/backup.js'
import { openDatabase } from './db/migrate.js'
import { parentPort } from './parentPort.js'

type ParentCommand = { type: 'backup' | 'restore'; id: number; path: string }

const isParentCommand = (data: unknown): data is ParentCommand =>
  typeof data === 'object' &&
  data !== null &&
  ['backup', 'restore'].includes((data as ParentCommand).type) &&
  typeof (data as ParentCommand).id === 'number' &&
  typeof (data as ParentCommand).path === 'string'

const run = async (file: string, command: ParentCommand) => {
  const client = openDatabase(file)
  try {
    if (command.type === 'backup') {
      await backupDatabaseTo(client, command.path)
    } else {
      await restoreDatabase(client, command.path)
    }
  } finally {
    client.close()
  }
}

export const registerParentCommands = (file: string) =>
  parentPort?.on('message', async ({ data }) => {
    if (!isParentCommand(data)) {
      return
    }
    try {
      await run(file, data)
      parentPort?.postMessage({ type: 'reply', id: data.id, ok: true })
    } catch (error) {
      parentPort?.postMessage({
        type: 'reply',
        id: data.id,
        ok: false,
        message: error instanceof Error ? error.message : String(error),
      })
    }
  })
