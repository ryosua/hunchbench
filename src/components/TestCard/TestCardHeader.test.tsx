import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi } from 'vitest'
import TestCardHeader from './TestCardHeader'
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

describe('TestCardHeader', () => {
  const user = userEvent.setup()
  const mockHandleDelete = vi.fn()
  const mockHandleEdit = vi.fn()
  const mockHandleToggleCollapse = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should render test card description and action buttons', () => {
    render(
      <TestCardHeader
        testCard={mockTestCard}
        deletingCard={false}
        isCollapsed={true}
        handleToggleCollapse={mockHandleToggleCollapse}
        handleDelete={mockHandleDelete}
        handleEdit={mockHandleEdit}
      />
    )

    expect(screen.getByRole('heading', { name: 'Test Card Description' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Expand test card' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Edit test card' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete test card' })).toBeInTheDocument()
  })

  it('should call handleEdit when edit button is clicked', async () => {
    render(
      <TestCardHeader
        testCard={mockTestCard}
        deletingCard={false}
        isCollapsed={true}
        handleToggleCollapse={mockHandleToggleCollapse}
        handleDelete={mockHandleDelete}
        handleEdit={mockHandleEdit}
      />
    )

    await user.click(screen.getByRole('button', { name: 'Edit test card' }))

    expect(mockHandleEdit).toHaveBeenCalledTimes(1)
    expect(mockHandleDelete).not.toHaveBeenCalled()
  })

  it('should call handleDelete when delete button is clicked', async () => {
    render(
      <TestCardHeader
        testCard={mockTestCard}
        deletingCard={false}
        isCollapsed={true}
        handleToggleCollapse={mockHandleToggleCollapse}
        handleDelete={mockHandleDelete}
        handleEdit={mockHandleEdit}
      />
    )

    await user.click(screen.getByRole('button', { name: 'Delete test card' }))

    expect(mockHandleDelete).toHaveBeenCalledTimes(1)
    expect(mockHandleEdit).not.toHaveBeenCalled()
  })

  it('should disable buttons when deletingCard is true', () => {
    render(
      <TestCardHeader
        testCard={mockTestCard}
        deletingCard={true}
        isCollapsed={true}
        handleToggleCollapse={mockHandleToggleCollapse}
        handleDelete={mockHandleDelete}
        handleEdit={mockHandleEdit}
      />
    )

    expect(screen.getByRole('button', { name: 'Expand test card' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Edit test card' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Delete test card' })).toBeDisabled()
  })

  it('should show loading spinner when deletingCard is true', () => {
    render(
      <TestCardHeader
        testCard={mockTestCard}
        deletingCard={true}
        isCollapsed={true}
        handleToggleCollapse={mockHandleToggleCollapse}
        handleDelete={mockHandleDelete}
        handleEdit={mockHandleEdit}
      />
    )

    expect(screen.getByRole('progressbar')).toBeInTheDocument()
    expect(screen.queryByTestId('DeleteOutlineIcon')).not.toBeInTheDocument()
  })

  it('should show delete icon when not deleting', () => {
    render(
      <TestCardHeader
        testCard={mockTestCard}
        deletingCard={false}
        isCollapsed={true}
        handleToggleCollapse={mockHandleToggleCollapse}
        handleDelete={mockHandleDelete}
        handleEdit={mockHandleEdit}
      />
    )

    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  })

  it('should call handleToggleCollapse when collapse button is clicked', async () => {
    render(
      <TestCardHeader
        testCard={mockTestCard}
        deletingCard={false}
        isCollapsed={true}
        handleToggleCollapse={mockHandleToggleCollapse}
        handleDelete={mockHandleDelete}
        handleEdit={mockHandleEdit}
      />
    )

    await user.click(screen.getByRole('button', { name: 'Expand test card' }))

    expect(mockHandleToggleCollapse).toHaveBeenCalledTimes(1)
  })

  it('should show collapse label when expanded', () => {
    render(
      <TestCardHeader
        testCard={mockTestCard}
        deletingCard={false}
        isCollapsed={false}
        handleToggleCollapse={mockHandleToggleCollapse}
        handleDelete={mockHandleDelete}
        handleEdit={mockHandleEdit}
      />
    )

    expect(screen.getByRole('button', { name: 'Collapse test card' })).toBeInTheDocument()
  })

  it('opens the evidence for the card from the test tube button', async () => {
    const handleOpenEvidence = vi.fn()
    render(
      <TestCardHeader
        testCard={mockTestCard}
        deletingCard={false}
        isCollapsed={true}
        handleToggleCollapse={mockHandleToggleCollapse}
        handleDelete={mockHandleDelete}
        handleEdit={mockHandleEdit}
        evidenceSummary={{ testCardId: 'test-card-1', count: 1, verdict: 'onTrackToInvalidate' }}
        handleOpenEvidence={handleOpenEvidence}
      />
    )

    await user.click(screen.getByRole('button', { name: 'Evidence (1): On track to invalidate' }))

    expect(handleOpenEvidence).toHaveBeenCalledTimes(1)
  })
})
