import { auth } from '@googleapis/searchconsole'

export const GOOGLE_SCOPES = [
  'https://www.googleapis.com/auth/analytics.readonly',
  'https://www.googleapis.com/auth/webmasters.readonly',
]

type ServiceAccountJson = { client_email?: string; [key: string]: unknown }

export const serviceAccountCredentials = (): ServiceAccountJson | undefined => {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON
  if (!raw) return undefined
  try {
    return JSON.parse(raw) as ServiceAccountJson
  } catch {
    throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON is not valid JSON')
  }
}

export const createGoogleAuth = () =>
  new auth.GoogleAuth({ credentials: serviceAccountCredentials(), scopes: GOOGLE_SCOPES })

let emailLookup: Promise<string | null> | undefined

const lookUpServiceAccountEmail = async (): Promise<string | null> => {
  const fromJson = serviceAccountCredentials()?.client_email
  if (fromJson) return fromJson
  try {
    const googleAuth = createGoogleAuth()
    const client = (await googleAuth.getClient()) as { targetPrincipal?: string }
    if (client.targetPrincipal) return client.targetPrincipal
    return (await googleAuth.getCredentials()).client_email ?? null
  } catch {
    return null
  }
}

export const serviceAccountEmail = () => (emailLookup ??= lookUpServiceAccountEmail())

export const googleSetupHint = (productName: string, accessSteps: string) => async () => {
  const email = await serviceAccountEmail()
  if (!email) {
    return `The server has no Google credentials yet. Set GOOGLE_SERVICE_ACCOUNT_JSON on the server, then give that service account read access in ${productName}.`
  }
  return `${accessSteps} ${email}`
}
