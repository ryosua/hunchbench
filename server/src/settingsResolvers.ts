import { GraphQLError } from 'graphql'
import {
  GOOGLE_SERVICE_ACCOUNT_SETTING,
  googleCredentialsChanged,
  parseServiceAccountKey,
  serviceAccountStatus,
} from './analytics/providers/google.js'
import { deleteSetting, writeSecretSetting } from './settings.js'

const userError = (message: string) =>
  new GraphQLError(message, { extensions: { code: 'BAD_USER_INPUT' } })

const parseKey = (keyJson: string) => {
  try {
    return parseServiceAccountKey(keyJson)
  } catch (error) {
    throw userError(error instanceof Error ? error.message : String(error))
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
