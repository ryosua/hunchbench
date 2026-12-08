import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { DndContext } from '@dnd-kit/core'
import TestCardsColumn from './TestCardsColumn'
import type { TestCard } from '../../graphql/types'

vi.mock('../TestCard', () => ({
  default: ({ testCard }: { testCard: TestCard }) => (
    <div data-testid={`test-card-${testCard.id}`}>Mock TestCard: {testCard.description}</div>
  ),
}))

const mockTestCards: TestCard[] = [
  {
    __typename: 'TestCard',
    id: 'test-card-1',
    description: 'First Test Card',
    hypothesis: 'First hypothesis',
    method: 'User interviews',
    criteria: 'User engagement',
    successCriteria: '70% satisfaction',
    targetAudience: 'Young professionals',
    dueDate: '2026-04-15',
    cost: 500,
    status: 'defined',
    position: 0,
    results: null,
    learning: null,
    assumptionId: 'assumption-1',
    notes: [],
  },
  {
    __typename: 'TestCard',
    id: 'test-card-2',
    description: 'Second Test Card',
    hypothesis: 'Second hypothesis',
    method: 'Surveys',
    criteria: 'Conversion rate',
    successCriteria: '5% increase',
    targetAudience: null,
    dueDate: null,
    cost: null,
    status: 'testing',
    position: 0,
    results: null,
    learning: null,
    assumptionId: 'assumption-2',
    notes: [],
  },
]

const setup = (props: Partial<Parameters<typeof TestCardsColumn>[0]> = {}) => {
  const defaultProps = {
    status: 'defined',
    label: 'Test Column',
    cards: mockTestCards,
    currentAssumptionFilter: undefined,
  }

  return render(
    <DndContext onDragEnd={() => {}}>
      <TestCardsColumn {...defaultProps} {...props} />
    </DndContext>
  )
}

describe('TestCardsColumn', () => {
  it('should render column label and card count', () => {
    setup()

    expect(screen.getByText('Test Column')).toBeInTheDocument()
    expect(screen.getByText('2')).toBeInTheDocument()
  })

  it('should render all test cards', () => {
    setup()

    expect(screen.getByTestId('test-card-test-card-1')).toBeInTheDocument()
    expect(screen.getByTestId('test-card-test-card-2')).toBeInTheDocument()
    expect(screen.getByText('Mock TestCard: First Test Card')).toBeInTheDocument()
    expect(screen.getByText('Mock TestCard: Second Test Card')).toBeInTheDocument()
  })

  it('should show "No cards in this column" when cards array is empty', () => {
    setup({ cards: [] })

    expect(screen.getByText('No cards in this column')).toBeInTheDocument()
    expect(screen.queryByTestId('test-card-test-card-1')).not.toBeInTheDocument()
  })

  it('should display correct card count when cards array is empty', () => {
    setup({ cards: [] })

    expect(screen.getByText('Test Column')).toBeInTheDocument()
    expect(screen.getByText('0')).toBeInTheDocument()
  })

  it('should pass currentAssumptionFilter to each TestCard', () => {
    setup({ currentAssumptionFilter: 'assumption-filter-123' })

    expect(screen.getByTestId('test-card-test-card-1')).toBeInTheDocument()
    expect(screen.getByTestId('test-card-test-card-2')).toBeInTheDocument()
  })

  it('should render with different status and label', () => {
    setup({
      status: 'testing',
      label: 'In Progress',
      cards: [mockTestCards[0]],
    })

    expect(screen.getByText('In Progress')).toBeInTheDocument()
    expect(screen.getByText('1')).toBeInTheDocument()
    expect(screen.getByTestId('test-card-test-card-1')).toBeInTheDocument()
  })

  it('should mark the column as a drop target while a card is dragged over it', () => {
    setup({ isDropTarget: true })

    expect(screen.getByRole('region', { name: 'Test Column test cards' })).toHaveAttribute(
      'data-drop-target',
      'true'
    )
  })

  it('should not mark the column as a drop target by default', () => {
    setup()

    expect(screen.getByRole('region', { name: 'Test Column test cards' })).toHaveAttribute(
      'data-drop-target',
      'false'
    )
  })
})
