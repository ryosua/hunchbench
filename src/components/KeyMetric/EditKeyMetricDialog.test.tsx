import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { MockedProvider } from '@apollo/client/testing/react'
import type { MockedResponse } from '@apollo/client/testing'
import EditKeyMetricDialog from './EditKeyMetricDialog'
import {
  CLEAR_ASSUMPTION_METRIC,
  GET_ANALYTICS_CONNECTIONS,
  GET_ANALYTICS_PROVIDERS,
  GET_KEY_METRIC_VALUE,
  GET_KEY_METRICS,
  SET_ASSUMPTION_METRIC,
} from '../../graphql/analytics'
import { UPDATE_ASSUMPTION } from '../../graphql/mutations'
import { GET_CANVAS_DATA } from '../../graphql/queries'
import type { AnalyticsConnection } from '../../graphql/analyticsTypes'
import type { Assumption } from '../../graphql/types'
import { gaConnection, providers, senderConnection } from '../Analytics/testFixtures'
import { keyMetricAssumption, subscribersValue, tiedAssumption } from './testFixtures'

const canvasId = 'canvas-1'
const ideaId = 'idea-1'

const loadMocks = (connections: AnalyticsConnection[]): MockedResponse[] => [
  {
    request: { query: GET_ANALYTICS_CONNECTIONS, variables: { ideaId } },
    result: { data: { analyticsConnections: connections } },
  },
  {
    request: { query: GET_ANALYTICS_PROVIDERS },
    result: { data: { analyticsProviders: providers } },
  },
]

const refetchMocks: MockedResponse[] = [
  {
    request: { query: GET_CANVAS_DATA, variables: { id: canvasId } },
    result: {
      data: {
        canvas: { id: canvasId, sections: [] },
      },
    },
  },
  {
    request: { query: GET_KEY_METRICS, variables: { canvasId } },
    result: { data: { keyMetrics: [] } },
  },
  {
    request: { query: GET_KEY_METRIC_VALUE, variables: { assumptionId: 'assumption-km' } },
    result: { data: { keyMetricValue: subscribersValue } },
  },
]

const metricResult = (metric: Assumption['metric']) => ({
  id: 'assumption-km',
  metric: metric
    ? {
        ...metric,
        query: { ...metric.query, filters: [] },
      }
    : null,
})

const renderDialog = (
  assumption: Assumption,
  mocks: MockedResponse[],
  connections: AnalyticsConnection[] = [senderConnection, gaConnection]
) => {
  const onClose = vi.fn()
  render(
    <MockedProvider mocks={[...loadMocks(connections), ...mocks, ...refetchMocks]}>
      <EditKeyMetricDialog
        assumption={assumption}
        ideaId={ideaId}
        canvasId={canvasId}
        onClose={onClose}
      />
    </MockedProvider>
  )
  return { onClose }
}

describe('EditKeyMetricDialog', () => {
  const user = userEvent.setup()

  it('ties a key metric to the latest value of a data source metric', async () => {
    const input = {
      connectionId: 'conn-sender',
      query: { metrics: ['subscribers'], filters: [] },
      aggregation: 'latest',
      rangeDays: 28,
    }
    const setResult = vi.fn(() => ({
      data: { setAssumptionMetric: metricResult(tiedAssumption.metric) },
    }))
    const { onClose } = renderDialog(keyMetricAssumption, [
      {
        request: {
          query: SET_ASSUMPTION_METRIC,
          variables: { assumptionId: 'assumption-km', input },
        },
        result: setResult,
      },
    ])

    const toggle = await screen.findByLabelText('Show a live value from a data source')
    expect(toggle).not.toBeChecked()
    expect(screen.queryByLabelText('Metric')).not.toBeInTheDocument()

    await user.click(toggle)
    expect(screen.getByRole('button', { name: 'Save Changes' })).toBeDisabled()
    await user.click(screen.getByLabelText('Metric'))
    await user.click(await screen.findByRole('option', { name: 'Active subscribers' }))
    await user.click(screen.getByRole('button', { name: /Latest value/ }))
    expect(screen.queryByRole('combobox', { name: 'Period' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))

    await waitFor(() => expect(setResult).toHaveBeenCalled())
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('counts a total over the chosen period', async () => {
    const input = {
      connectionId: 'conn-ga',
      query: { metrics: ['eventCount'], filters: [] },
      aggregation: 'total',
      rangeDays: 90,
    }
    const setResult = vi.fn(() => ({
      data: {
        setAssumptionMetric: {
          id: 'assumption-km',
          metric: {
            connectionId: 'conn-ga',
            connection: {
              id: 'conn-ga',
              name: 'example.com',
              provider: 'googleAnalytics',
              providerLabel: 'Google Analytics 4',
            },
            query: { metrics: ['eventCount'], filters: [] },
            aggregation: 'total',
            rangeDays: 90,
          },
        },
      },
    }))
    renderDialog(
      keyMetricAssumption,
      [
        {
          request: {
            query: SET_ASSUMPTION_METRIC,
            variables: { assumptionId: 'assumption-km', input },
          },
          result: setResult,
        },
      ],
      [gaConnection]
    )

    await user.click(await screen.findByLabelText('Show a live value from a data source'))
    await user.click(screen.getByLabelText('Metric'))
    await user.click(await screen.findByRole('option', { name: 'Event count' }))
    await user.click(screen.getByRole('combobox', { name: 'Period' }))
    await user.click(await screen.findByRole('option', { name: 'Last 90 days' }))
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))

    await waitFor(() => expect(setResult).toHaveBeenCalled())
  })

  it('removes the live value and keeps the text', async () => {
    const clearResult = vi.fn(() => ({
      data: { clearAssumptionMetric: metricResult(null) },
    }))
    const { onClose } = renderDialog(tiedAssumption, [
      {
        request: { query: CLEAR_ASSUMPTION_METRIC, variables: { assumptionId: 'assumption-km' } },
        result: clearResult,
      },
    ])

    const toggle = await screen.findByLabelText('Show a live value from a data source')
    expect(toggle).toBeChecked()
    expect(screen.getByLabelText('Metric')).toHaveValue('Active subscribers')
    await user.click(toggle)
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))

    await waitFor(() => expect(clearResult).toHaveBeenCalled())
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('saves new wording without resetting an unchanged live value', async () => {
    const updateResult = vi.fn(() => ({
      data: {
        updateAssumption: {
          id: 'assumption-km',
          description: 'Email signups',
          status: 'NoEvidence',
          position: 0,
          canvasSectionId: 'section-metrics',
        },
      },
    }))
    const { onClose } = renderDialog(tiedAssumption, [
      {
        request: {
          query: UPDATE_ASSUMPTION,
          variables: { id: 'assumption-km', input: { description: 'Email signups' } },
        },
        result: updateResult,
      },
    ])

    const text = await screen.findByLabelText(/Assumption Content/)
    await user.clear(text)
    await user.type(text, 'Email signups')
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))

    await waitFor(() => expect(updateResult).toHaveBeenCalled())
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('asks for a data source when the canvas has none', async () => {
    renderDialog(keyMetricAssumption, [], [])

    await user.click(await screen.findByLabelText('Show a live value from a data source'))

    expect(screen.getByText('Connect a data source from the Dashboard first.')).toBeInTheDocument()
  })
})
