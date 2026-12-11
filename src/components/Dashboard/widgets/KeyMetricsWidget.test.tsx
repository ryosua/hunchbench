import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MockedProvider } from '@apollo/client/testing/react'
import KeyMetricsWidget from './KeyMetricsWidget'
import { GET_KEY_METRICS } from '../../../graphql/analytics'
import type { KeyMetric } from '../../../graphql/analyticsTypes'
import { subscribersValue } from '../../KeyMetric/testFixtures'

const renderWidget = (keyMetrics: KeyMetric[]) =>
  render(
    <MockedProvider
      mocks={[
        {
          request: { query: GET_KEY_METRICS, variables: { canvasId: 'canvas-1', refresh: false } },
          result: { data: { keyMetrics } },
        },
      ]}
    >
      <KeyMetricsWidget canvasId="canvas-1" refresh={false} />
    </MockedProvider>
  )

const signUps: KeyMetric = {
  assumption: { id: 'a-1', description: 'Email signups' },
  provider: 'sender',
  providerLabel: 'Sender.net',
  value: {
    ...subscribersValue,
    assumptionId: 'a-1',
    metric: 'newSubscribers',
    label: 'New sign-ups',
    aggregation: 'total',
    rangeDays: 30,
    value: 12,
    formatted: '12',
    previousValue: 8,
  },
}

const revenue: KeyMetric = {
  assumption: { id: 'a-2', description: 'Affiliate revenue: YTD = $16 + ~$50 not paid out yet' },
  provider: null,
  providerLabel: null,
  value: null,
}

describe('KeyMetricsWidget', () => {
  it('shows live key metrics with their values next to manual ones', async () => {
    renderWidget([signUps, revenue])

    const live = await screen.findByRole('listitem', { name: 'Email signups' })
    expect(within(live).getByText('12')).toBeInTheDocument()
    expect(within(live).getByText(/New sign-ups · last 30 days/)).toBeInTheDocument()
    expect(within(live).getByText('▲ 50%')).toBeInTheDocument()

    const manual = screen.getByRole('listitem', { name: /Affiliate revenue/ })
    expect(within(manual).getByText('Manual')).toBeInTheDocument()
  })

  it('keeps the row when a live value fails to load', async () => {
    renderWidget([
      {
        ...signUps,
        value: {
          ...signUps.value!,
          value: null,
          formatted: null,
          error: { kind: 'quota', message: '429 Too Many Requests', provider: 'Sender.net' },
        },
      },
    ])

    const row = await screen.findByRole('listitem', { name: 'Email signups' })
    expect(within(row).getByText('Live value unavailable')).toHaveAttribute(
      'title',
      'Sender.net is limiting requests right now. Try again in a few minutes.'
    )
  })

  it('explains how to add key metrics when there are none', async () => {
    renderWidget([])

    expect(await screen.findByText(/No key metrics yet/)).toBeInTheDocument()
  })
})
