import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { MockedProvider } from '@apollo/client/testing/react'
import type { MockedResponse } from '@apollo/client/testing'
import WidgetDialog from './WidgetDialog'
import { ADD_DASHBOARD_WIDGET, GET_DASHBOARD } from '../../graphql/analytics'
import { gaConnection, providers } from '../Analytics/testFixtures'

const renderDialog = (mocks: MockedResponse[], hasActiveTests = true, hasKeyMetrics = false) =>
  render(
    <MockedProvider mocks={mocks}>
      <WidgetDialog
        open
        onClose={vi.fn()}
        ideaId="idea-1"
        connections={[gaConnection]}
        providers={providers}
        hasActiveTests={hasActiveTests}
        hasKeyMetrics={hasKeyMetrics}
      />
    </MockedProvider>
  )

describe('WidgetDialog', () => {
  const user = userEvent.setup()

  it('adds a top list of traffic sources', async () => {
    const input = {
      type: 'topList',
      title: 'Traffic sources',
      width: 6,
      connectionId: 'conn-ga',
      query: { metrics: ['activeUsers'], dimension: 'sessionSource', filters: [], limit: 10 },
      flagAnomalies: false,
    }
    const addResult = vi.fn(() => ({
      data: { addDashboardWidget: { id: 'w-1', position: 0, ...input, query: { ...input.query } } },
    }))
    renderDialog([
      {
        request: { query: ADD_DASHBOARD_WIDGET, variables: { ideaId: 'idea-1', input } },
        result: addResult,
      },
      {
        request: { query: GET_DASHBOARD, variables: { ideaId: 'idea-1' } },
        result: {
          data: { dashboard: { id: 'd', ideaId: 'idea-1', rangeDays: 28, widgets: [] } },
        },
      },
    ])

    await user.click(screen.getByRole('button', { name: /Top list/ }))
    await user.click(screen.getByLabelText('Metrics'))
    await user.click(await screen.findByRole('option', { name: 'Active users' }))
    expect(screen.getByRole('button', { name: 'Add widget' })).toBeDisabled()
    await user.click(screen.getByLabelText('Break down by'))
    await user.click(await screen.findByRole('option', { name: 'Session source' }))
    await user.type(screen.getByLabelText('Title'), 'Traffic sources')
    await user.click(screen.getByRole('button', { name: 'Add widget' }))

    await waitFor(() => expect(addResult).toHaveBeenCalled())
  })

  it('offers anomaly flags for a time series', async () => {
    renderDialog([])

    await user.click(screen.getByRole('button', { name: /Time series/ }))

    expect(screen.getByLabelText(/Flag unusual days/)).not.toBeChecked()
    expect(screen.queryByLabelText('Break down by')).not.toBeInTheDocument()
  })

  it('only offers Active tests when the dashboard does not have it', () => {
    const { unmount } = renderDialog([], true)
    expect(screen.queryByRole('button', { name: /Active tests/ })).not.toBeInTheDocument()
    unmount()

    renderDialog([], false)
    expect(screen.getByRole('button', { name: /Active tests/ })).toBeInTheDocument()
  })

  it('adds a Key metrics widget without a data source', async () => {
    const input = {
      type: 'keyMetrics',
      title: 'Key metrics',
      width: 6,
      connectionId: null,
      query: null,
      flagAnomalies: false,
    }
    const addResult = vi.fn(() => ({
      data: { addDashboardWidget: { id: 'w-2', position: 0, ...input } },
    }))
    renderDialog([
      {
        request: { query: ADD_DASHBOARD_WIDGET, variables: { ideaId: 'idea-1', input } },
        result: addResult,
      },
      {
        request: { query: GET_DASHBOARD, variables: { ideaId: 'idea-1' } },
        result: {
          data: { dashboard: { id: 'd', ideaId: 'idea-1', rangeDays: 28, widgets: [] } },
        },
      },
    ])

    await user.click(screen.getByRole('button', { name: /Key metrics/ }))
    expect(screen.queryByLabelText('Data source')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add widget' }))

    await waitFor(() => expect(addResult).toHaveBeenCalled())
  })

  it('only offers Key metrics when the dashboard does not have it', () => {
    renderDialog([], true, true)

    expect(screen.queryByRole('button', { name: /Key metrics/ })).not.toBeInTheDocument()
  })
})
