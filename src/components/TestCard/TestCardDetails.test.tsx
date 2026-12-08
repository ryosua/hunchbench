import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import TestCardDetails from './TestCardDetails'
import type { TestCard } from '../../graphql/types'

const mockTestCard: TestCard = {
  __typename: 'TestCard',
  id: 'test-card-1',
  description: 'Test Card Description',
  hypothesis: 'This is a test hypothesis',
  method: 'User interviews and surveys',
  criteria: 'Measure user engagement metrics',
  successCriteria: 'At least 70% user satisfaction',
  targetAudience: 'Young professionals aged 25-35',
  dueDate: '2026-04-15',
  cost: 500,
  status: 'defined',
  position: 0,
  results: null,
  learning: null,
  assumptionId: 'assumption-1',
  notes: [],
}

describe('TestCardDetails', () => {
  it('should render all test card details with values', () => {
    render(<TestCardDetails testCard={mockTestCard} />)

    expect(screen.getByText('Hypothesis')).toBeInTheDocument()
    expect(screen.getByText('This is a test hypothesis')).toBeInTheDocument()

    expect(screen.getByText('Method')).toBeInTheDocument()
    expect(screen.getByText('User interviews and surveys')).toBeInTheDocument()

    expect(screen.getByText('Measurement Criteria')).toBeInTheDocument()
    expect(screen.getByText('Measure user engagement metrics')).toBeInTheDocument()

    expect(screen.getByText('Success Criteria')).toBeInTheDocument()
    expect(screen.getByText('At least 70% user satisfaction')).toBeInTheDocument()

    expect(screen.getByText('Target Audience')).toBeInTheDocument()
    expect(screen.getByText('Young professionals aged 25-35')).toBeInTheDocument()

    expect(screen.getByText('Due Date')).toBeInTheDocument()
    expect(
      screen.getByText(new Date('2026-04-15T00:00:00').toLocaleDateString())
    ).toBeInTheDocument()

    expect(screen.getByText('Est. Cost')).toBeInTheDocument()
    expect(screen.getByText('$500')).toBeInTheDocument()
  })

  it('should display "-" for null or empty optional fields', () => {
    const testCardWithNulls: TestCard = {
      ...mockTestCard,
      targetAudience: null,
      dueDate: null,
      cost: null,
    }

    render(<TestCardDetails testCard={testCardWithNulls} />)

    expect(screen.getByText('Target Audience')).toBeInTheDocument()
    expect(screen.getAllByText('-')).toHaveLength(3)
  })

  it('should display "-" for empty string optional fields', () => {
    const testCardWithEmptyStrings: TestCard = {
      ...mockTestCard,
      targetAudience: '',
      dueDate: '',
    }

    render(<TestCardDetails testCard={testCardWithEmptyStrings} />)

    expect(screen.getAllByText('-')).toHaveLength(2)
  })

  it('should format cost with dollar sign when cost is provided', () => {
    const testCardWithCost: TestCard = {
      ...mockTestCard,
      cost: 1000,
    }

    render(<TestCardDetails testCard={testCardWithCost} />)

    expect(screen.getByText('$1000')).toBeInTheDocument()
  })

  it('should render only hypothesis when collapsed', () => {
    render(<TestCardDetails testCard={mockTestCard} isCollapsed={true} />)

    expect(screen.getByText('Hypothesis')).toBeInTheDocument()
    expect(screen.getByText('This is a test hypothesis')).toBeInTheDocument()
    expect(screen.queryByText('Method')).not.toBeInTheDocument()
    expect(screen.queryByText('Measurement Criteria')).not.toBeInTheDocument()
  })
})
