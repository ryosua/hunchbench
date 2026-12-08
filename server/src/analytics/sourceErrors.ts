import { MissingEncryptionKeyError } from './secrets.js'
import type { SourceError } from './types.js'

const googleCredentialProblems =
  /default credentials|invalid_grant|invalid_rapt|reauth|getAccessToken|impersonat|UNAUTHENTICATED|insufficient authentication scopes|Could not load the default credentials/i

export class NotConfiguredError extends Error {}

export class ProviderAuthError extends Error {}

const messageOf = (error: unknown) => {
  if (!(error instanceof Error)) return String(error)
  const details = (error as Error & { details?: unknown }).details
  return typeof details === 'string' && details && !error.message.includes(details)
    ? `${error.message.replace(/:\s*$/, '')}: ${details}`
    : error.message
}

export const toSourceError = (error: unknown): SourceError => {
  const message = messageOf(error)
  if (error instanceof NotConfiguredError || error instanceof MissingEncryptionKeyError) {
    return { kind: 'notConfigured', message }
  }
  if (error instanceof ProviderAuthError) return { kind: 'credentials', message }
  if (googleCredentialProblems.test(message)) {
    return {
      kind: 'credentials',
      message: `Google credentials are missing or expired on the server (${message.split('\n')[0]}). Set GOOGLE_SERVICE_ACCOUNT_JSON, or sign in locally with \`gcloud auth application-default login\`.`,
    }
  }
  if (
    /PERMISSION_DENIED|does not have (sufficient )?permission|User does not have/i.test(message)
  ) {
    return {
      kind: 'credentials',
      message: `The service account cannot read this property. Give it Viewer access. (${message.split('\n')[0]})`,
    }
  }
  return { kind: 'other', message }
}
