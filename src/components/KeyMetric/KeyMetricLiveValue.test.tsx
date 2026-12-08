import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MockedProvider } from '@apollo/client/testing/react'
import type { MockedResponse } from '@apollo/client/testing'
import KeyMetricLiveValue from './KeyMetricLiveValue'
import { GET_KEY_METRIC_VALUE } from '../../graphql/analytics'
import { subscribersMetric, subscribersValue } from './testFixtures'

const request = { query: GET_KEY_METRIC_VALUE, variables: { assumptionId: 'assumption-km' } }

const renderValue = (mocks: MockedResponse[]) =>
  render(
    <MockedProvider mocks={mocks}>
      <KeyMetricLiveValue assumptionId="assumption-km" metric={subscribersMetric} />
    </MockedProvider>
  )

describe('KeyMetricLiveValue', () => {
  it('shows the live value with its metric and period', async () => {
    renderValue([{ request, result: { data: { keyMetricValue: subscribersValue } } }])

    expect(screen.getByText('Loading live value…')).toBeInTheDocument()
    expect(await screen.findByText('412')).toBeInTheDocument()
    expect(screen.getByText('Active subscribers · latest')).toBeInTheDocument()
  })

  it('says quietly when the data source fails', async () => {
    renderValue([
      {
        request,
        result: {
          data: {
            keyMetricValue: {
              ...subscribersValue,
              value: null,
              formatted: null,
              error: { kind: 'credentials', message: 'Sender.net rejected the API token.' },
            },
          },
        },
      },
    ])

    const unavailable = await screen.findByText('Live value unavailable')
    expect(unavailable).toHaveAttribute('title', 'Sender.net rejected the API token.')
  })

  it('says quietly when the request fails', async () => {
    renderValue([{ request, error: new Error('Network down') }])

    expect(await screen.findByText('Live value unavailable')).toBeInTheDocument()
  })

  it('says when there is no data yet', async () => {
    renderValue([
      {
        request,
        result: { data: { keyMetricValue: { ...subscribersValue, value: null, formatted: null } } },
      },
    ])

    expect(await screen.findByText('No data yet')).toBeInTheDocument()
  })
})
