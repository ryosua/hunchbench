import { MissingEncryptionKeyError } from './secrets.js'
import type { SourceError, SourceErrorKind } from './types.js'

const googleCredentialProblems =
  /default credentials|invalid_grant|invalid_rapt|reauth|getAccessToken|impersonat|UNAUTHENTICATED|insufficient authentication scopes|Could not load the default credentials/i

const permissionProblems =
  /PERMISSION_DENIED|does not have (sufficient )?permission|User does not have/i

const quotaProblems = /RESOURCE_EXHAUSTED|quota|rate limit|too many requests|\b429\b/i

const invalidQueryProblems =
  /INVALID_ARGUMENT|is not a valid (metric|dimension)|did you mean|unknown (metric|dimension)/i

const unrecognizedField = /Field (\S+?) is not a valid (metric|dimension)/i

export class NotConfiguredError extends Error {}

export class ProviderAuthError extends Error {}

const messageOf = (error: unknown) => {
  if (!(error instanceof Error)) return String(error)
  const details = (error as Error & { details?: unknown }).details
  return typeof details === 'string' && details && !error.message.includes(details)
    ? `${error.message.replace(/:\s*$/, '')}: ${details}`
    : error.message
}

export const errorKindOf = (message: string): SourceErrorKind => {
  if (googleCredentialProblems.test(message)) return 'credentials'
  if (permissionProblems.test(message)) return 'permission'
  if (quotaProblems.test(message)) return 'quota'
  if (invalidQueryProblems.test(message)) return 'invalidQuery'
  return 'other'
}

const subjectOf = (message: string) => {
  const match = unrecognizedField.exec(message)
  return match ? { subject: match[1], subjectType: match[2].toLowerCase() } : {}
}

const kindOf = (error: unknown, message: string): SourceErrorKind => {
  if (error instanceof NotConfiguredError || error instanceof MissingEncryptionKeyError) {
    return 'notConfigured'
  }
  if (error instanceof ProviderAuthError) return 'credentials'
  return errorKindOf(message)
}

const guidance = (kind: SourceErrorKind, message: string) => {
  const firstLine = message.split('\n')[0]
  if (kind === 'credentials' && googleCredentialProblems.test(message)) {
    return `Google credentials are missing or expired (${firstLine}). Paste a service account key in Settings, or sign in locally with \`gcloud auth application-default login\`.`
  }
  if (kind === 'permission') {
    return `The service account cannot read this property. Give it Viewer access. (${firstLine})`
  }
  return message
}

export const toSourceError = (error: unknown, provider?: string): SourceError => {
  const message = messageOf(error)
  const kind = kindOf(error, message)
  return {
    kind,
    message: guidance(kind, message),
    ...(provider ? { provider } : {}),
    ...(kind === 'invalidQuery' ? subjectOf(message) : {}),
  }
}
