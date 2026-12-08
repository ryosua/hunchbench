import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MockedProvider, type MockedProviderProps } from '@apollo/client/testing/react'
import { describe, it, expect, vi } from 'vitest'
import AssumptionFacts from './AssumptionFacts'
import { CREATE_FACT, DELETE_FACT, UPDATE_FACT } from '../../graphql/mutations'
import { GET_CANVAS_DATA } from '../../graphql/queries'
import type { Assumption, Fact } from '../../graphql/types'

const fact: Fact = {
  __typename: 'Fact',
  id: 'fact-1',
  text: 'There are no UL 3700 listed products available on the market',
  supports: true,
  sources: ['https://example.com/ul-3700', 'Phone call with an inspector'],
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
  assumptionId: 'assumption-1',
}

const baseAssumption: Assumption = {
  __typename: 'Assumption',
  id: 'assumption-1',
  description: 'Buyers need a listed product',
  status: 'NoEvidence',
  position: 0,
  canvasSectionId: 'section-1',
  testCards: [],
  notes: [],
  facts: [],
}

const getCanvasDataMock = {
  request: { query: GET_CANVAS_DATA, variables: { id: 'canvas-1' } },
  result: {
    data: {
      canvas: {
        __typename: 'Canvas',
        id: 'canvas-1',
        sections: [],
      },
    },
  },
}

const renderFacts = (assumption: Assumption, mocks: MockedProviderProps['mocks'] = []) =>
  render(
    <MockedProvider mocks={[...(mocks ?? []), getCanvasDataMock]}>
      <AssumptionFacts assumption={assumption} canvasId="canvas-1" open onClose={vi.fn()} />
    </MockedProvider>
  )

describe('AssumptionFacts', () => {
  it('shows an empty state when the assumption has no facts', () => {
    renderFacts(baseAssumption)

    expect(screen.getByText('Facts for: Buyers need a listed product')).toBeInTheDocument()
    expect(screen.getByText(/No facts yet/)).toBeInTheDocument()
  })

  it('lists facts with their stance and sources', () => {
    renderFacts({ ...baseAssumption, facts: [fact, { ...fact, id: 'fact-2', supports: false }] })

    expect(screen.getAllByText(fact.text)).toHaveLength(2)
    expect(screen.getByText('Supports', { selector: 'span' })).toBeInTheDocument()
    expect(screen.getByText('Contradicts', { selector: 'span' })).toBeInTheDocument()
    const [sources] = screen.getAllByRole('list', { name: 'Sources' })
    expect(within(sources).getByRole('link', { name: fact.sources[0] })).toHaveAttribute(
      'href',
      fact.sources[0]
    )
    expect(within(sources).getByText('Phone call with an inspector')).toBeInTheDocument()
    expect(within(sources).queryByRole('link', { name: 'Phone call with an inspector' })).toBeNull()
  })

  it('disables Add Fact until the fact has text', async () => {
    const user = userEvent.setup()
    renderFacts(baseAssumption)

    const addButton = screen.getByRole('button', { name: 'Add Fact' })
    expect(addButton).toBeDisabled()

    await user.type(screen.getByRole('textbox', { name: 'Fact' }), 'Something true')

    expect(addButton).toBeEnabled()
  })

  it('adds a contradicting fact with one source per line', async () => {
    const user = userEvent.setup()
    const result = vi.fn(() => ({
      data: {
        createFact: {
          ...fact,
          text: 'Inverters are cheap',
          supports: false,
          sources: ['https://a.example', 'https://b.example'],
        },
      },
    }))
    renderFacts(baseAssumption, [
      {
        request: {
          query: CREATE_FACT,
          variables: {
            input: {
              assumptionId: 'assumption-1',
              text: 'Inverters are cheap',
              supports: false,
              sources: ['https://a.example', 'https://b.example'],
            },
          },
        },
        result,
      },
    ])

    await user.click(screen.getByRole('button', { name: 'Contradicts' }))
    await user.type(screen.getByRole('textbox', { name: 'Fact' }), '  Inverters are cheap ')
    await user.type(
      screen.getByRole('textbox', { name: 'Sources' }),
      'https://a.example{Enter}{Enter}  https://b.example  '
    )
    await user.click(screen.getByRole('button', { name: 'Add Fact' }))

    await waitFor(() => expect(result).toHaveBeenCalled())
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Fact' })).toHaveValue(''))
    expect(screen.getByRole('button', { name: 'Supports' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('edits a fact', async () => {
    const user = userEvent.setup()
    const result = vi.fn(() => ({
      data: { updateFact: { ...fact, supports: false, sources: [] } },
    }))
    renderFacts({ ...baseAssumption, facts: [fact] }, [
      {
        request: {
          query: UPDATE_FACT,
          variables: {
            id: 'fact-1',
            input: { text: fact.text, supports: false, sources: [] },
          },
        },
        result,
      },
    ])

    await user.click(screen.getByRole('button', { name: 'Edit fact' }))
    const [editText] = screen.getAllByRole('textbox', { name: 'Fact' })
    expect(editText).toHaveValue(fact.text)
    const [editContradicts] = screen.getAllByRole('button', { name: 'Contradicts' })
    await user.click(editContradicts)
    await user.clear(screen.getAllByRole('textbox', { name: 'Sources' })[0])
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(result).toHaveBeenCalled())
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Save' })).toBeNull())
  })

  it('cancels editing a fact', async () => {
    const user = userEvent.setup()
    renderFacts({ ...baseAssumption, facts: [fact] })

    await user.click(screen.getByRole('button', { name: 'Edit fact' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.getByText(fact.text)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull()
  })

  it('deletes a fact', async () => {
    const user = userEvent.setup()
    const result = vi.fn(() => ({
      data: { deleteFact: { __typename: 'Fact', id: 'fact-1', assumptionId: 'assumption-1' } },
    }))
    renderFacts({ ...baseAssumption, facts: [fact] }, [
      { request: { query: DELETE_FACT, variables: { id: 'fact-1' } }, result },
    ])

    await user.click(screen.getByRole('button', { name: 'Delete fact' }))

    await waitFor(() => expect(result).toHaveBeenCalled())
  })
})
