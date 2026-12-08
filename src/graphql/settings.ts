import { gql } from '@apollo/client'

export type GoogleCredentialSource = 'SAVED' | 'ENVIRONMENT' | 'APPLICATION_DEFAULT' | 'NONE'

export type GoogleServiceAccount = {
  __typename?: 'GoogleServiceAccount'
  source: GoogleCredentialSource
  clientEmail: string | null
}

const SERVICE_ACCOUNT_FIELDS = 'source clientEmail'

export const GET_GOOGLE_SERVICE_ACCOUNT = gql`
  query GetGoogleServiceAccount {
    googleServiceAccount {
      ${SERVICE_ACCOUNT_FIELDS}
    }
  }
`

export const SAVE_GOOGLE_SERVICE_ACCOUNT = gql`
  mutation SaveGoogleServiceAccount($keyJson: String!) {
    saveGoogleServiceAccount(keyJson: $keyJson) {
      ${SERVICE_ACCOUNT_FIELDS}
    }
  }
`

export const CLEAR_GOOGLE_SERVICE_ACCOUNT = gql`
  mutation ClearGoogleServiceAccount {
    clearGoogleServiceAccount {
      ${SERVICE_ACCOUNT_FIELDS}
    }
  }
`
