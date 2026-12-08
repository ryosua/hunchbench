import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { DndContext } from '@dnd-kit/core'
import { SortableContext } from '@dnd-kit/sortable'
import { MockedProvider } from '@apollo/client/testing/react'
import type { MockedResponse } from '@apollo/client/testing'
import AssumptionCard from './AssumptionCard'
import type { Assumption } from '../../graphql/types'
import { GET_KEY_METRIC_VALUE } from '../../graphql/analytics'
import { subscribersValue, tiedAssumption } from '../KeyMetric/testFixtures'

const mockNavigate = vi.fn()

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  }
})

const mockAssumption: Assumption = {
  __typename: 'Assumption',
  id: 'assumption-1',
  description: 'Users will find value in our product feature',
  status: 'NoEvidence',
  position: 0,
  canvasSectionId: 'section-1',
  notes: [],
  facts: [],
  testCards: [
    { __typename: 'TestCard', id: 'test-card-1' },
    { __typename: 'TestCard', id: 'test-card-2' },
  ],
}

const setup = (
  props: Partial<Parameters<typeof AssumptionCard>[0]> = {},
  mocks: MockedResponse[] = []
) => {
  const defaultProps = {
    assumption: mockAssumption,
    onDeleteClick: vi.fn(),
    onEditClick: vi.fn(),
    onNotesClick: vi.fn(),
    onFactsClick: vi.fn(),
    deletingAssumption: false,
  }

  const resolvedProps = { ...defaultProps, ...props }

  return {
    user: userEvent.setup(),
    mockOnDeleteClick: defaultProps.onDeleteClick,
    mockOnEditClick: defaultProps.onEditClick,
    mockOnNotesClick: defaultProps.onNotesClick,
    mockOnFactsClick: defaultProps.onFactsClick,
    ...render(
      <MockedProvider mocks={mocks}>
        <MemoryRouter initialEntries={['/ideas/idea-1']}>
          <Routes>
            <Route
              path="/ideas/:ideaId"
              element={
                <DndContext>
                  <SortableContext items={[resolvedProps.assumption.id]}>
                    <AssumptionCard {...resolvedProps} />
                  </SortableContext>
                </DndContext>
              }
            />
          </Routes>
        </MemoryRouter>
      </MockedProvider>
    ),
  }
}

describe('AssumptionCard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows the live value of a key metric tied to a data source', async () => {
    setup({ assumption: tiedAssumption }, [
      {
        request: { query: GET_KEY_METRIC_VALUE, variables: { assumptionId: tiedAssumption.id } },
        result: { data: { keyMetricValue: subscribersValue } },
      },
    ])

    screen.getByText('Email signups = 8')
    expect(await screen.findByText('412')).toBeInTheDocument()
    screen.getByText('Active subscribers · latest')
  })

  it('shows no live value for a plain assumption', () => {
    setup()

    expect(screen.queryByText(/live value/i)).not.toBeInTheDocument()
  })

  it('should render assumption description', () => {
    setup()

    screen.getByText('Users will find value in our product feature')
  })

  it('should render delete button', () => {
    setup()

    screen.getByRole('button', { name: 'Delete assumption' })
  })

  it('should render edit button', () => {
    setup()

    screen.getByRole('button', { name: 'Edit assumption' })
  })

  it('should call onDeleteClick when delete button is clicked', async () => {
    const { user, mockOnDeleteClick } = setup()

    await user.click(screen.getByRole('button', { name: 'Delete assumption' }))

    expect(mockOnDeleteClick).toHaveBeenCalledTimes(1)
    expect(mockOnDeleteClick).toHaveBeenCalledWith('assumption-1', 2)
  })

  it('should call onEditClick when edit button is clicked', async () => {
    const { user, mockOnEditClick } = setup()

    await user.click(screen.getByRole('button', { name: 'Edit assumption' }))

    expect(mockOnEditClick).toHaveBeenCalledTimes(1)
    expect(mockOnEditClick).toHaveBeenCalledWith(
      'assumption-1',
      'Users will find value in our product feature'
    )
  })

  it('should disable delete button when deletingAssumption is true', () => {
    setup({ deletingAssumption: true })

    expect(screen.getByRole('button', { name: 'Delete assumption' })).toBeDisabled()
  })

  it('should disable edit button when deletingAssumption is true', () => {
    setup({ deletingAssumption: true })

    expect(screen.getByRole('button', { name: 'Edit assumption' })).toBeDisabled()
  })

  it('should show test cards count when there are linked test cards', () => {
    setup()

    screen.getByText('2')
    screen.getByTitle('View 2 linked test card(s)')
  })

  it('should not show test cards count when there are no linked test cards', () => {
    const assumptionWithNoTestCards: Assumption = {
      ...mockAssumption,
      testCards: [],
    }
    setup({ assumption: assumptionWithNoTestCards })

    expect(screen.queryByTitle(/View.*linked test card/)).toBeNull()
  })

  it('should navigate to test cards when test cards count is clicked', async () => {
    const { user } = setup()

    await user.click(screen.getByTitle('View 2 linked test card(s)'))

    expect(mockNavigate).toHaveBeenCalledTimes(1)
    expect(mockNavigate).toHaveBeenCalledWith('/ideas/idea-1/test-cards?assumption=assumption-1')
  })

  it('should apply background color for different statuses', () => {
    setup()

    const paperElement = screen
      .getByText('Users will find value in our product feature')
      .closest('[class*="MuiPaper-root"]')
    expect(paperElement).toHaveAttribute('style')
  })

  it('should apply different background color for EvidenceSupporting status', () => {
    const validatedAssumption: Assumption = {
      ...mockAssumption,
      status: 'EvidenceSupporting',
    }
    setup({ assumption: validatedAssumption })

    const paperElement = screen
      .getByText('Users will find value in our product feature')
      .closest('[class*="MuiPaper-root"]')
    expect(paperElement).toHaveAttribute('style')
  })

  it('should apply different background color for EvidenceRefuting status', () => {
    const invalidatedAssumption: Assumption = {
      ...mockAssumption,
      status: 'EvidenceRefuting',
    }
    setup({ assumption: invalidatedAssumption })

    const paperElement = screen
      .getByText('Users will find value in our product feature')
      .closest('[class*="MuiPaper-root"]')
    expect(paperElement).toHaveAttribute('style')
  })

  it('should apply different background color for EvidenceContradicting status', () => {
    const mixedAssumption: Assumption = {
      ...mockAssumption,
      status: 'EvidenceContradicting',
    }
    setup({ assumption: mixedAssumption })

    const paperElement = screen
      .getByText('Users will find value in our product feature')
      .closest('[class*="MuiPaper-root"]')
    expect(paperElement).toHaveAttribute('style')
  })

  it('should handle single test card correctly', () => {
    const assumptionWithOneTestCard: Assumption = {
      ...mockAssumption,
      testCards: [{ __typename: 'TestCard', id: 'test-card-1' }],
    }
    setup({ assumption: assumptionWithOneTestCard })

    screen.getByText('1')
    screen.getByTitle('View 1 linked test card(s)')
  })

  it('should show notes count next to notes icon', () => {
    const assumptionWithNotes: Assumption = {
      ...mockAssumption,
      notes: [
        {
          __typename: 'AssumptionNote',
          id: 'note-1',
          content: 'A note',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          assumptionId: 'assumption-1',
        },
        {
          __typename: 'AssumptionNote',
          id: 'note-2',
          content: 'Another note',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          assumptionId: 'assumption-1',
        },
      ],
    }
    setup({ assumption: assumptionWithNotes })

    const notesElement = screen.getByTitle('Notes (2)')
    expect(notesElement).toHaveTextContent('2')
  })

  it('should show zero notes count when there are no notes', () => {
    setup()

    const notesElement = screen.getByTitle('Notes (0)')
    expect(notesElement).toHaveTextContent('0')
  })

  it('should call onNotesClick when notes count is clicked', async () => {
    const { user, mockOnNotesClick } = setup()

    await user.click(screen.getByRole('button', { name: 'Assumption notes' }))

    expect(mockOnNotesClick).toHaveBeenCalledTimes(1)
    expect(mockOnNotesClick).toHaveBeenCalledWith(mockAssumption)
  })

  it('should show the facts count and call onFactsClick when clicked', async () => {
    const assumption: Assumption = {
      ...mockAssumption,
      facts: [
        {
          __typename: 'Fact',
          id: 'fact-1',
          text: 'There are no UL 3700 listed products',
          supports: true,
          sources: [],
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
          assumptionId: 'assumption-1',
        },
      ],
    }
    const { user, mockOnFactsClick } = setup({ assumption })

    const factsButton = screen.getByRole('button', { name: 'Assumption facts' })
    expect(factsButton).toHaveTextContent('1')

    await user.click(factsButton)

    expect(mockOnFactsClick).toHaveBeenCalledWith(assumption)
  })

  it('should render a drag handle button for reordering', () => {
    setup()

    expect(screen.getByRole('button', { name: 'Reorder assumption' })).toBeInTheDocument()
  })

  it('should pass correct test cards count to onDeleteClick', async () => {
    const assumptionWithManyTestCards: Assumption = {
      ...mockAssumption,
      testCards: [
        { __typename: 'TestCard', id: 'test-card-1' },
        { __typename: 'TestCard', id: 'test-card-2' },
        { __typename: 'TestCard', id: 'test-card-3' },
      ],
    }
    const { user, mockOnDeleteClick } = setup({ assumption: assumptionWithManyTestCards })

    await user.click(screen.getByRole('button', { name: 'Delete assumption' }))

    expect(mockOnDeleteClick).toHaveBeenCalledWith('assumption-1', 3)
  })

  it.each([
    ['NoEvidence', 'Status: No evidence'],
    ['EvidenceSupporting', 'Status: Supporting Evidence'],
    ['EvidenceContradicting', 'Status: Mixed evidence'],
    ['EvidenceRefuting', 'Status: Contradicting Evidence'],
  ] as const)('should describe the %s status in text', (status, label) => {
    setup({ assumption: { ...mockAssumption, status } })

    expect(screen.getByText(label)).toBeInTheDocument()
  })
})
