import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { MockedProvider } from '@apollo/client/testing/react'
import type { MockedResponse } from '@apollo/client/testing'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import Dashboard from './Dashboard'
import {
  ADD_PRESET_WIDGETS,
  GET_ACTIVE_TESTS,
  GET_ANALYTICS_CONNECTIONS,
  GET_ANALYTICS_PROVIDERS,
  GET_DASHBOARD,
  GET_WIDGET_DATA,
  SET_DASHBOARD_RANGE,
} from '../../graphql/analytics'
import type { AnalyticsConnection, DashboardWidget } from '../../graphql/analyticsTypes'
import { gaConnection, providers, statWidgetData } from '../Analytics/testFixtures'

const visitorsWidget: DashboardWidget = {
  id: 'widget-visitors',
  type: 'statGroup',
  title: 'Visitors',
  position: 1,
  width: 6,
  connectionId: 'conn-ga',
  query: { metrics: ['activeUsers', 'engagementRate'], dimension: null, filters: [], limit: null },
  flagAnomalies: false,
}

const activeTestsWidget: DashboardWidget = {
  id: 'widget-tests',
  type: 'activeTests',
  title: 'Active tests',
  position: 0,
  width: 12,
  connectionId: null,
  query: null,
  flagAnomalies: false,
}

const dashboardMock = (widgets: DashboardWidget[]): MockedResponse => ({
  request: { query: GET_DASHBOARD, variables: { ideaId: 'idea-1' } },
  result: {
    data: {
      dashboard: {
        __typename: 'Dashboard',
        id: 'dash-1',
        ideaId: 'idea-1',
        rangeDays: 28,
        widgets,
      },
    },
  },
})

const baseMocks = (
  widgets: DashboardWidget[],
  connections: AnalyticsConnection[]
): MockedResponse[] => [
  dashboardMock(widgets),
  {
    request: { query: GET_ANALYTICS_CONNECTIONS, variables: { ideaId: 'idea-1' } },
    result: { data: { analyticsConnections: connections } },
  },
  {
    request: { query: GET_ANALYTICS_PROVIDERS },
    result: { data: { analyticsProviders: providers } },
  },
]

const renderDashboard = (mocks: MockedResponse[]) =>
  render(
    <MockedProvider mocks={mocks}>
      <MemoryRouter initialEntries={['/ideas/idea-1/dashboard']}>
        <Routes>
          <Route
            path="/ideas/:ideaId/dashboard"
            element={<Dashboard ideaId="idea-1" canvasId="canvas-1" ideaName="Meal Kit Club" />}
          />
        </Routes>
      </MemoryRouter>
    </MockedProvider>
  )

describe('Dashboard', () => {
  const user = userEvent.setup()

  it('asks for a data source when none is connected', async () => {
    renderDashboard(baseMocks([], []))

    expect(await screen.findByText('Connect analytics to this idea')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add a data source' }))
    expect(
      await screen.findByRole('dialog', { name: /Data sources for "Meal Kit Club"/ })
    ).toBeInTheDocument()
  })

  it('offers the recommended widgets once a data source is connected', async () => {
    const addPresets = vi.fn(() => ({ data: { addPresetWidgets: { id: 'dash-1' } } }))
    renderDashboard([
      ...baseMocks([], [gaConnection]),
      {
        request: { query: ADD_PRESET_WIDGETS, variables: { ideaId: 'idea-1' } },
        result: addPresets,
      },
      dashboardMock([]),
    ])

    await user.click(await screen.findByRole('button', { name: 'Add recommended widgets' }))

    await waitFor(() => expect(addPresets).toHaveBeenCalled())
  })

  it('shows widgets with their numbers and the change from the previous period', async () => {
    renderDashboard([
      ...baseMocks([activeTestsWidget, visitorsWidget], [gaConnection]),
      {
        request: {
          query: GET_WIDGET_DATA,
          variables: { widgetId: 'widget-visitors', rangeDays: 28, refresh: false },
        },
        result: { data: { widgetData: statWidgetData } },
      },
      {
        request: { query: GET_ACTIVE_TESTS, variables: { canvasId: 'canvas-1', refresh: false } },
        result: {
          data: {
            activeTests: [
              {
                testCard: {
                  id: 'card-1',
                  description: 'Renters will join a waitlist',
                  dueDate: null,
                  successCriteria: '100 sign-ups',
                },
                evidenceCount: 1,
                verdict: 'onTrackToValidate',
                headline: '62 so far, projected 108',
                progress: 0.62,
                providers: ['Google Analytics 4'],
              },
            ],
          },
        },
      },
    ])

    const visitors = await screen.findByRole('region', { name: 'Visitors' })
    const activeUsers = await within(visitors).findByRole('figure', { name: 'Active users' })
    expect(within(activeUsers).getByText('3,058')).toBeInTheDocument()
    expect(within(activeUsers).getByText('▲ 71%')).toBeInTheDocument()
    expect(within(visitors).getByText('56.5%')).toBeInTheDocument()
    expect(within(visitors).getByText('▲ 3 pt')).toBeInTheDocument()

    const tests = screen.getByRole('region', { name: 'Active tests' })
    expect(
      await within(tests).findByRole('link', { name: 'Renters will join a waitlist' })
    ).toHaveAttribute('href', '/ideas/idea-1/test-cards?evidence=card-1')
    expect(within(tests).getByText('On track to validate')).toBeInTheDocument()
  })

  it('saves a new date range', async () => {
    const setRange = vi.fn(() => ({
      data: { setDashboardRange: { __typename: 'Dashboard', id: 'dash-1', rangeDays: 7 } },
    }))
    renderDashboard([
      ...baseMocks([], [gaConnection]),
      {
        request: { query: SET_DASHBOARD_RANGE, variables: { ideaId: 'idea-1', rangeDays: 7 } },
        result: setRange,
      },
    ])

    await user.click(await screen.findByRole('button', { name: '7 days' }))

    await waitFor(() => expect(setRange).toHaveBeenCalled())
    expect(screen.getByRole('button', { name: '7 days' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('shows edit controls in edit mode', async () => {
    renderDashboard([
      ...baseMocks([visitorsWidget], [gaConnection]),
      {
        request: {
          query: GET_WIDGET_DATA,
          variables: { widgetId: 'widget-visitors', rangeDays: 28, refresh: false },
        },
        result: { data: { widgetData: statWidgetData } },
      },
    ])

    await user.click(await screen.findByRole('button', { name: 'Edit' }))

    expect(screen.getByRole('button', { name: 'Move Visitors' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Remove Visitors' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Visitors width' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(screen.queryByRole('button', { name: 'Remove Visitors' })).not.toBeInTheDocument()
  })
})
