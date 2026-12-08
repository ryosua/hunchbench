import { describe, expect, it } from 'vitest'
import { parseServiceAccountKey } from './google'

const key = {
  type: 'service_account',
  client_email: 'hunchbench@project.iam.gserviceaccount.com',
  private_key: '-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----\n',
}

describe('parseServiceAccountKey', () => {
  it('accepts a service account key file', () => {
    expect(parseServiceAccountKey(JSON.stringify(key)).client_email).toBe(key.client_email)
  })

  it('explains text that is not JSON', () => {
    expect(() => parseServiceAccountKey('not json')).toThrow('not valid JSON')
  })

  it('rejects other Google JSON files', () => {
    expect(() =>
      parseServiceAccountKey(JSON.stringify({ type: 'authorized_user', client_id: 'x' }))
    ).toThrow('not a service account key')
  })
})
