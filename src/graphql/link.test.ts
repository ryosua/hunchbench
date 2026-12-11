import { ApolloClient, ApolloLink, InMemoryCache, gql } from '@apollo/client'
import { Observable } from 'rxjs'
import { describe, expect, it } from 'vitest'
import { createLink } from './link'

const SAVE = gql`
  mutation Save($id: ID!, $input: AnalyticsEvidenceInput!) {
    updateAnalyticsEvidence(id: $id, input: $input) {
      id
    }
  }
`

describe('createLink', () => {
  it('removes nested __typename keys from outgoing variables', async () => {
    const sent: Record<string, unknown>[] = []
    const capture = new ApolloLink(
      (operation) =>
        new Observable((observer) => {
          sent.push(operation.variables)
          observer.next({ data: { updateAnalyticsEvidence: { __typename: 'Evidence', id: '1' } } })
          observer.complete()
        })
    )
    const client = new ApolloClient({ link: createLink(capture), cache: new InMemoryCache() })

    await client.mutate({
      mutation: SAVE,
      variables: {
        id: '1',
        input: {
          __typename: 'AnalyticsEvidence',
          query: {
            __typename: 'AnalyticsQuery',
            metrics: ['eventCount'],
            filters: [
              { __typename: 'QueryFilter', field: 'eventName', operator: 'equals', values: ['a'] },
            ],
          },
          rule: { __typename: 'VerdictRule', kind: 'topRank', key: 'reddit' },
        },
      },
    })

    expect(sent[0]).toEqual({
      id: '1',
      input: {
        query: {
          metrics: ['eventCount'],
          filters: [{ field: 'eventName', operator: 'equals', values: ['a'] }],
        },
        rule: { kind: 'topRank', key: 'reddit' },
      },
    })
  })
})
