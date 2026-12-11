import { SETTINGS_PATH } from '../../../routing/paths'
import type { UserMessage } from './userMessage'

export type SourceErrorLike = {
  kind: string
  message?: string
  provider?: string | null
  subject?: string | null
  subjectType?: string | null
}

const isGoogle = (provider: string) => provider.startsWith('Google')

const reconnectHint = (provider: string) =>
  isGoogle(provider)
    ? 'Add a fresh service account key in Settings.'
    : 'Edit it in Data sources and test the connection.'

export const sourceErrorMessage = ({
  kind,
  provider,
  subject,
  subjectType,
}: SourceErrorLike): UserMessage => {
  const name = provider || 'The data source'
  const connection = provider ? `Your ${provider} connection` : 'This data source'
  switch (kind) {
    case 'credentials':
      return {
        message: `${connection} needs to be reconnected. ${reconnectHint(provider ?? '')}`,
        retryable: false,
        ...(provider && isGoogle(provider)
          ? { action: { label: 'Reconnect', href: SETTINGS_PATH } }
          : {}),
      }
    case 'permission':
      return {
        message: `${name} won't let Hunchbench read this. Give the service account Viewer access, then try again.`,
        retryable: false,
      }
    case 'quota':
      return {
        message: `${name} is limiting requests right now. Try again in a few minutes.`,
        retryable: true,
      }
    case 'invalidQuery':
      return {
        message: subject
          ? `${name} didn't recognize the ${subjectType || 'field'} '${subject}'. Check the name or pick one from the list.`
          : `${name} couldn't run this query. Check the metric, breakdown and filters.`,
        retryable: false,
      }
    case 'notConfigured':
      return {
        message: `${connection} isn't fully set up yet. Finish its settings in Data sources.`,
        retryable: false,
      }
    default:
      return {
        message: `${name} didn't load. Please try again.`,
        retryable: true,
      }
  }
}
