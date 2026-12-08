import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { MockedProvider } from '@apollo/client/testing/react'
import type { MockedResponse } from '@apollo/client/testing'
import LeanCanvas from './LeanCanvas'
import { GET_CANVAS_DATA } from '../../graphql/queries'
import {
  GET_ANALYTICS_CONNECTIONS,
  GET_ANALYTICS_PROVIDERS,
  GET_KEY_METRIC_VALUE,
} from '../../graphql/analytics'
import type { Assumption, CanvasSection } from '../../graphql/types'
import { providers, senderConnection } from '../Analytics/testFixtures'
import { subscribersValue, tiedAssumption } from '../KeyMetric/testFixtures'

const problemAssumption: Assumption = {
  id: 'assumption-problem',
  description: 'Busy parents have no time to plan meals',
  status: 'NoEvidence',
  position: 0,
  canvasSectionId: 'section-problem',
  testCards: [],
  notes: [],
  facts: [],
  metric: null,
}

const section = (id: string, name: string, assumptions: Assumption[]): CanvasSection => ({
  id,
  name,
  content: '',
  canvasId: 'canvas-1',
  assumptions,
})

const mocks: MockedResponse[] = [
  {
    request: { query: GET_CANVAS_DATA, variables: { id: 'canvas-1' } },
    result: {
      data: {
        canvas: {
          id: 'canvas-1',
          sections: [
            section('section-problem', 'Problem', [problemAssumption]),
            section('section-metrics', 'Key Metrics', [tiedAssumption]),
          ],
        },
      },
    },
  },
  {
    request: { query: GET_KEY_METRIC_VALUE, variables: { assumptionId: tiedAssumption.id } },
    result: { data: { keyMetricValue: subscribersValue } },
  },
  {
    request: { query: GET_ANALYTICS_CONNECTIONS, variables: { ideaId: 'idea-1' } },
    result: { data: { analyticsConnections: [senderConnection] } },
  },
  {
    request: { query: GET_ANALYTICS_PROVIDERS },
    result: { data: { analyticsProviders: providers } },
  },
]

const renderCanvas = () =>
  render(
    <MockedProvider mocks={mocks}>
      <MemoryRouter initialEntries={['/ideas/idea-1']}>
        <Routes>
          <Route
            path="/ideas/:ideaId"
            element={<LeanCanvas ideaId="idea-1" selectedCanvasId="canvas-1" />}
          />
        </Routes>
      </MemoryRouter>
    </MockedProvider>
  )

const sectionNamed = async (name: string) => {
  const heading = await screen.findByRole('heading', { name })
  return heading.closest('section') as HTMLElement
}

describe('LeanCanvas', () => {
  const user = userEvent.setup()

  it('credits Lean Canvas and links to its license', async () => {
    renderCanvas()

    expect(await screen.findByText(/Lean Canvas by Ash Maurya/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'CC BY-SA 3.0' })).toHaveAttribute(
      'href',
      'https://creativecommons.org/licenses/by-sa/3.0/'
    )
  })

  it('shows the live value on a tied key metric card', async () => {
    renderCanvas()

    const metrics = await sectionNamed('Key Metrics')
    expect(within(metrics).getByText('Email signups = 8')).toBeInTheDocument()
    expect(await within(metrics).findByText('412')).toBeInTheDocument()
  })

  it('offers a live value when editing a Key Metrics assumption', async () => {
    renderCanvas()

    const metrics = await sectionNamed('Key Metrics')
    await user.click(within(metrics).getByRole('button', { name: 'Edit assumption' }))

    expect(await screen.findByLabelText('Show a live value from a data source')).toBeChecked()
    expect(screen.getByRole('dialog', { name: 'Edit key metric' })).toBeInTheDocument()
  })

  it('does not offer a live value outside Key Metrics', async () => {
    renderCanvas()

    const problem = await sectionNamed('Problem')
    await user.click(within(problem).getByRole('button', { name: 'Edit assumption' }))

    expect(await screen.findByRole('dialog', { name: 'Edit Assumption' })).toBeInTheDocument()
    expect(screen.queryByText('Live value')).not.toBeInTheDocument()
  })
})
