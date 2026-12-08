import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { TestCard } from 'graphql/types'
import TestCardPreview from './TestCardPreview'

const testCard: TestCard = {
  __typename: 'TestCard',
  id: 'tc-1',
  description: 'Pricing test',
  hypothesis: 'Users will pay',
  method: 'Landing page',
  criteria: 'Signups',
  successCriteria: '100 signups',
  targetAudience: null,
  dueDate: null,
  cost: null,
  results: null,
  learning: null,
  status: 'defined',
  position: 0,
  assumptionId: 'assumption-1',
  notes: [],
}

describe('TestCardPreview', () => {
  it('shows the card title and hypothesis without actions', () => {
    render(<TestCardPreview testCard={testCard} />)

    expect(screen.getByText('Pricing test')).toBeInTheDocument()
    expect(screen.getByText('Users will pay')).toBeInTheDocument()
    expect(screen.queryByText('Landing page')).not.toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
