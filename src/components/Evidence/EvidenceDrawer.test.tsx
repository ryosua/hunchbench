import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { MockedProvider } from '@apollo/client/testing/react'
import type { MockedResponse } from '@apollo/client/testing'
import { MemoryRouter, useLocation } from 'react-router-dom'
import EvidenceDrawer from './EvidenceDrawer'
import {
  DELETE_EVIDENCE,
  GET_ANALYTICS_CONNECTIONS,
  GET_ANALYTICS_PROVIDERS,
  GET_EVIDENCE,
  GET_EVIDENCE_RESULT,
  GET_EVIDENCE_SUMMARIES,
} from '../../graphql/analytics'
import { UPDATE_TEST_CARD } from '../../graphql/mutations'
import { GET_CANVAS_DATA, GET_TEST_CARDS_DATA } from '../../graphql/queries'
import {
  gaConnection,
  providers,
  signUpEvidence,
  signUpResult,
  testCard,
} from '../Analytics/testFixtures'

const baseMocks = (evidence = [signUpEvidence]): MockedResponse[] => [
  {
    request: { query: GET_EVIDENCE, variables: { testCardId: 'card-1' } },
    result: { data: { evidence } },
  },
  {
    request: { query: GET_ANALYTICS_CONNECTIONS, variables: { ideaId: 'idea-1' } },
    result: { data: { analyticsConnections: [gaConnection] } },
  },
  {
    request: { query: GET_ANALYTICS_PROVIDERS },
    result: { data: { analyticsProviders: providers } },
  },
  {
    request: { query: GET_EVIDENCE_RESULT, variables: { evidenceId: 'evidence-1' } },
    result: { data: { evidenceResult: signUpResult } },
  },
]

const LocationProbe = ({ onChange }: { onChange: (search: string) => void }) => {
  onChange(useLocation().search)
  return null
}

const renderDrawer = (
  mocks: MockedResponse[],
  {
    status = 'testing',
    onLocation = vi.fn(),
  }: { status?: string; onLocation?: (search: string) => void } = {}
) =>
  render(
    <MockedProvider mocks={mocks}>
      <MemoryRouter initialEntries={['/ideas/idea-1/test-cards?evidence=card-1']}>
        <EvidenceDrawer
          ideaId="idea-1"
          canvasId="canvas-1"
          testCards={[{ ...testCard, status }]}
          summaries={[{ testCardId: 'card-1', count: 1, verdict: 'onTrackToValidate' }]}
        />
        <LocationProbe onChange={onLocation} />
      </MemoryRouter>
    </MockedProvider>
  )

describe('EvidenceDrawer', () => {
  const user = userEvent.setup()

  it('shows each piece of evidence with its verdict and numbers', async () => {
    renderDrawer(baseMocks())

    expect(
      screen.getByRole('heading', { name: 'Busy parents will join a waitlist' })
    ).toBeInTheDocument()
    expect(screen.getByText('100 sign-ups by the due date', { exact: false })).toBeInTheDocument()
    const item = await screen.findByRole('article', { name: 'Waitlist sign-ups' })
    expect(
      await within(item).findByText('62 so far, projected 108 by Dec 6 (target 100)')
    ).toBeInTheDocument()
    expect(within(item).getByText('On track to validate')).toBeInTheDocument()
    expect(within(item).getByText(/Rule: Reach 100 by the end date/)).toBeInTheDocument()
  })

  it('has room for other evidence types', async () => {
    renderDrawer(baseMocks())

    expect(screen.getByRole('tab', { name: 'Interviews · later' })).toBeDisabled()
    await screen.findByText('62 so far, projected 108 by Dec 6 (target 100)')
    await user.click(screen.getByRole('button', { name: 'Add evidence' }))
    expect(await screen.findByRole('menuitem', { name: /Customer interview/ })).toHaveAttribute(
      'aria-disabled',
      'true'
    )
    expect(screen.getByRole('menuitem', { name: /Analytics metric/ })).not.toHaveAttribute(
      'aria-disabled'
    )
  })

  it('moves the card to the suggested column when asked', async () => {
    const updateResult = vi.fn(() => ({
      data: { updateTestCard: { ...testCard, status: 'validated', notes: [] } },
    }))
    renderDrawer([
      ...baseMocks(),
      {
        request: {
          query: UPDATE_TEST_CARD,
          variables: { id: 'card-1', input: { status: 'validated' } },
        },
        result: updateResult,
      },
      {
        request: { query: GET_CANVAS_DATA, variables: { id: 'canvas-1' } },
        result: { data: { canvas: null } },
      },
      {
        request: {
          query: GET_TEST_CARDS_DATA,
          variables: { assumptionId: null, includeAssumption: false, canvasId: 'canvas-1' },
        },
        result: { data: { testCards: [] } },
      },
    ])

    expect(screen.getByText('Suggested: Validated')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Move to Validated' }))

    await waitFor(() => expect(updateResult).toHaveBeenCalled())
  })

  it('only suggests a move for cards in Testing', () => {
    renderDrawer(baseMocks(), { status: 'validated' })

    expect(screen.queryByRole('button', { name: /Move to/ })).not.toBeInTheDocument()
  })

  it('removes evidence from its menu', async () => {
    const deleteResult = vi.fn(() => ({ data: { deleteEvidence: { id: 'evidence-1' } } }))
    renderDrawer([
      ...baseMocks(),
      {
        request: { query: DELETE_EVIDENCE, variables: { id: 'evidence-1' } },
        result: deleteResult,
      },
      ...baseMocks([]).slice(0, 1),
      {
        request: { query: GET_EVIDENCE_SUMMARIES, variables: { canvasId: 'canvas-1' } },
        result: { data: { evidenceSummaries: [] } },
      },
    ])

    await user.click(await screen.findByRole('button', { name: 'Actions for Waitlist sign-ups' }))
    await user.click(screen.getByRole('menuitem', { name: 'Remove' }))

    await waitFor(() => expect(deleteResult).toHaveBeenCalled())
  })

  it('closes by clearing the evidence parameter', async () => {
    const onLocation = vi.fn()
    renderDrawer(baseMocks(), { onLocation })

    await user.click(screen.getByRole('button', { name: 'Close evidence' }))

    expect(onLocation).toHaveBeenLastCalledWith('')
  })
})
