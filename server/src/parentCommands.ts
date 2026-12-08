import { backupDatabaseTo } from './db/backup.js'
import { openDatabase } from './db/migrate.js'
import { parentPort } from './parentPort.js'

type ParentCommand = { type: 'backup'; id: number; path: string }

const isBackupCommand = (data: unknown): data is ParentCommand =>
  typeof data === 'object' &&
  data !== null &&
  (data as ParentCommand).type === 'backup' &&
  typeof (data as ParentCommand).id === 'number' &&
  typeof (data as ParentCommand).path === 'string'

const backup = async (file: string, destination: string) => {
  const client = openDatabase(file)
  try {
    await backupDatabaseTo(client, destination)
  } finally {
    client.close()
  }
}

export const registerParentCommands = (file: string) =>
  parentPort?.on('message', async ({ data }) => {
    if (!isBackupCommand(data)) {
      return
    }
    try {
      await backup(file, data.path)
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
