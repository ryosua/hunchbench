import { auth } from '@googleapis/searchconsole'
import { readSecretSetting } from '../../settings.js'

export const GOOGLE_SCOPES = [
  'https://www.googleapis.com/auth/analytics.readonly',
  'https://www.googleapis.com/auth/webmasters.readonly',
]

export const GOOGLE_SERVICE_ACCOUNT_SETTING = 'googleServiceAccountJson'

export type ServiceAccountJson = { client_email?: string; [key: string]: unknown }

export type ServiceAccountSource = 'SAVED' | 'ENVIRONMENT' | 'APPLICATION_DEFAULT' | 'NONE'

export const parseServiceAccountKey = (
  raw: string
): ServiceAccountJson & { client_email: string } => {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error('The key is not valid JSON. Paste the whole key file from Google Cloud.')
  }
  const key = (typeof parsed === 'object' && parsed !== null ? parsed : {}) as ServiceAccountJson
  if (key.type !== 'service_account' || typeof key.client_email !== 'string' || !key.private_key) {
    throw new Error(
      'This is not a service account key. In Google Cloud, open the service account, then Keys → Add key → JSON.'
    )
  }
  return key as ServiceAccountJson & { client_email: string }
}

const environmentCredentials = (): ServiceAccountJson | undefined => {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON
  if (!raw) return undefined
  try {
    return JSON.parse(raw) as ServiceAccountJson
  } catch {
    throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON is not valid JSON')
  }
}

const savedCredentials = async (): Promise<ServiceAccountJson | undefined> => {
  const raw = await readSecretSetting(GOOGLE_SERVICE_ACCOUNT_SETTING)
  return raw ? (JSON.parse(raw) as ServiceAccountJson) : undefined
}

export const serviceAccountCredentials = async (): Promise<ServiceAccountJson | undefined> =>
  (await savedCredentials()) ?? environmentCredentials()

const changeListeners = new Set<() => void>()

export const onGoogleCredentialsChange = (listener: () => void) => {
  changeListeners.add(listener)
}

export const createGoogleAuth = async () =>
  new auth.GoogleAuth({ credentials: await serviceAccountCredentials(), scopes: GOOGLE_SCOPES })

const lookUpApplicationDefaultEmail = async (): Promise<string | null> => {
  try {
    const googleAuth = new auth.GoogleAuth({ scopes: GOOGLE_SCOPES })
    const client = (await googleAuth.getClient()) as { targetPrincipal?: string }
    if (client.targetPrincipal) return client.targetPrincipal
    return (await googleAuth.getCredentials()).client_email ?? null
  } catch {
    return null
  }
}

type ServiceAccountStatus = { source: ServiceAccountSource; clientEmail: string | null }

const lookUpStatus = async (): Promise<ServiceAccountStatus> => {
  const saved = await savedCredentials()
  if (saved?.client_email) return { source: 'SAVED', clientEmail: saved.client_email }
  const fromEnvironment = environmentCredentials()?.client_email
  if (fromEnvironment) return { source: 'ENVIRONMENT', clientEmail: fromEnvironment }
  const fromDefault = await lookUpApplicationDefaultEmail()
  return fromDefault
    ? { source: 'APPLICATION_DEFAULT', clientEmail: fromDefault }
    : { source: 'NONE', clientEmail: null }
}

let statusLookup: Promise<ServiceAccountStatus> | undefined

export const serviceAccountStatus = () => (statusLookup ??= lookUpStatus())

export const serviceAccountEmail = async () => (await serviceAccountStatus()).clientEmail

export const googleCredentialsChanged = () => {
  statusLookup = undefined
  changeListeners.forEach((listener) => listener())
}

export const googleSetupHint = (productName: string, accessSteps: string) => async () => {
  const email = await serviceAccountEmail()
  if (!email) {
    return `Hunchbench has no Google credentials yet. Paste a service account key in Settings (the gear in the top bar), then give that service account read access in ${productName}.`
  }
  return `${accessSteps} ${email}`
}
