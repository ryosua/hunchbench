import { messageOf, userError } from './errors.js'
import {
  GOOGLE_SERVICE_ACCOUNT_SETTING,
  googleCredentialsChanged,
  parseServiceAccountKey,
  serviceAccountStatus,
} from './analytics/providers/google.js'
import { deleteSetting, writeSecretSetting } from './settings.js'

const parseKey = (keyJson: string) => {
  try {
    return parseServiceAccountKey(keyJson)
  } catch (error) {
    throw userError(messageOf(error))
  }
}

export const settingsResolvers = {
  Query: {
    googleServiceAccount: () => serviceAccountStatus(),
  },
  Mutation: {
    saveGoogleServiceAccount: async (_: unknown, { keyJson }: { keyJson: string }) => {
      const key = parseKey(keyJson.trim())
      await writeSecretSetting(GOOGLE_SERVICE_ACCOUNT_SETTING, JSON.stringify(key))
      googleCredentialsChanged()
      return serviceAccountStatus()
    },
    clearGoogleServiceAccount: async () => {
      await deleteSetting(GOOGLE_SERVICE_ACCOUNT_SETTING)
      googleCredentialsChanged()
      return serviceAccountStatus()
    },
  },
}
