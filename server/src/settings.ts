import { decryptSecret, encryptSecret, serverKey } from './analytics/secrets.js'
import { prisma } from './db.js'

export const readSecretSetting = async (key: string) => {
  const row = await prisma.setting.findUnique({ where: { key } })
  return row ? decryptSecret(row.value, serverKey()) : null
}

export const writeSecretSetting = (key: string, value: string) => {
  const stored = encryptSecret(value, serverKey())
  return prisma.setting.upsert({
    where: { key },
    create: { key, value: stored },
    update: { value: stored },
  })
}

export const deleteSetting = (key: string) => prisma.setting.deleteMany({ where: { key } })
