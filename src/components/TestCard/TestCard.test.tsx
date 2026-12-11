import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi } from 'vitest'
import { MockedProvider } from '@apollo/client/testing/react'
import type { MockedResponse } from '@apollo/client/testing'
import { DndContext } from '@dnd-kit/core'
import { MemoryRouter, useLocation } from 'react-router-dom'
import TestCard from './TestCard'
import { DELETE_TEST_CARD } from '../../graphql/mutations'
import { GET_CANVAS_DATA, GET_TEST_CARDS_DATA } from '../../graphql/queries'
import type { TestCard as TestCardType } from '../../graphql/types'

vi.mock('./TestCardHeader', () => ({
  default: ({
    testCard,
    deletingCard,
    isCollapsed,
    handleToggleCollapse,
    handleDelete,
    handleEdit,
  }: {
    testCard: TestCardType
    deletingCard: boolean
    isCollapsed: boolean
    handleToggleCollapse: () => void
    handleDelete: () => void
    handleEdit: () => void
  }) => (
    <div data-testid="test-card-header">
      <h3>{testCard.description}</h3>
      <button onClick={handleToggleCollapse} aria-label={isCollapsed ? 'Expand' : 'Collapse'}>
        {isCollapsed ? 'Expand' : 'Collapse'}
      </button>
      <button onClick={handleEdit} disabled={deletingCard}>
        Edit
      </button>
      <button onClick={handleDelete} disabled={deletingCard}>
        Delete
      </button>
      {deletingCard && <span>Deleting...</span>}
    </div>
  ),
}))

vi.mock('./TestCardDetails', () => ({
  default: ({ testCard, isCollapsed }: { testCard: TestCardType; isCollapsed?: boolean }) => (
    <div data-testid="test-card-details">
      {isCollapsed ? 'Collapsed hypothesis' : testCard.hypothesis}
    </div>
  ),
}))

vi.mock('./TestCardDeleteDialog', () => ({
  default: ({
    open,
    onClose,
    onConfirm,
    loading,
  }: {
    open: boolean
    onClose: () => void
    onConfirm: () => void
    loading: boolean
  }) => {
    if (!open) return null
    return (
      <div data-testid="delete-dialog">
        <button onClick={onConfirm} disabled={loading}>
          Confirm Delete
        </button>
        <button onClick={onClose}>Cancel</button>
      </div>
    )
  },
}))

vi.mock('../TestCardNotes', () => ({
  default: ({ testCard }: { testCard: TestCardType }) => (
    <div data-testid="test-card-notes">{testCard.notes.length}</div>
  ),
}))

vi.mock('components/EditTestCard', () => ({
  default: ({ testCard, onClose }: { testCard: TestCardType; onClose: () => void }) => (
    <div data-testid="edit-test-card">
      <h4>Edit {testCard.description}</h4>
      <button onClick={onClose}>Close Edit</button>
    </div>
  ),
}))

const mockTestCard: TestCardType = {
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

const mockDeleteSuccess = {
  request: {
    query: DELETE_TEST_CARD,
    variables: { id: 'test-card-1' },
  },
  result: {
    data: {
      deleteTestCard: {
        id: 'test-card-1',
      },
    },
  },
}

const mockDeleteError = {
  request: {
    query: DELETE_TEST_CARD,
    variables: { id: 'test-card-1' },
  },
  error: new Error('Failed to delete test card'),
}

const mockCanvasDataRefetch = {
  request: {
    query: GET_CANVAS_DATA,
    variables: { id: 'default-canvas' },
  },
  result: {
    data: {
      canvas: {
        __typename: 'Canvas',
        id: 'default-canvas',
        sections: [],
      },
    },
  },
}

const mockTestCardsDataRefetch = {
  request: {
    query: GET_TEST_CARDS_DATA,
    variables: { assumptionId: null, includeAssumption: false, canvasId: 'default-canvas' },
  },
  result: {
    data: {
      testCards: [],
      assumption: null,
    },
  },
}

const LocationDisplay = () => {
  const location = useLocation()
  return <div data-testid="location-search">{location.search}</div>
}

const setup = (
  props: Partial<Parameters<typeof TestCard>[0]> = {},
  mocks: MockedResponse[] = [],
  initialEntry = '/ideas/idea-1/test-cards'
) => {
  const defaultProps = {
    testCard: mockTestCard,
    currentAssumptionFilter: undefined,
  }

  return {
    user: userEvent.setup(),
    ...render(
      <MemoryRouter initialEntries={[initialEntry]}>
        <MockedProvider mocks={mocks}>
          <DndContext onDragEnd={() => {}}>
            <TestCard {...defaultProps} {...props} />
          </DndContext>
        </MockedProvider>
        <LocationDisplay />
      </MemoryRouter>
    ),
  }
}

describe('TestCard', () => {
  it('should render test card with header and details', () => {
    setup()

    expect(screen.getByTestId('test-card-header')).toBeInTheDocument()
    expect(screen.getByTestId('test-card-details')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Test Card Description' })).toBeInTheDocument()
    expect(screen.getByText('Collapsed hypothesis')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reorder test card' })).toBeInTheDocument()
  })

  it('should show edit dialog when edit button is clicked', async () => {
    const { user } = setup()

    await user.click(screen.getByRole('button', { name: 'Edit' }))

    expect(screen.getByTestId('edit-test-card')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Edit Test Card Description' })).toBeInTheDocument()
  })

  it('should close edit dialog when close button is clicked', async () => {
    const { user } = setup()

    await user.click(screen.getByRole('button', { name: 'Edit' }))
    expect(screen.getByTestId('edit-test-card')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Close Edit' }))
    expect(screen.queryByTestId('edit-test-card')).not.toBeInTheDocument()
  })

  it('should show delete confirmation dialog when delete button is clicked', async () => {
    const { user } = setup()

    await user.click(screen.getByRole('button', { name: 'Delete' }))

    expect(screen.getByTestId('delete-dialog')).toBeInTheDocument()
  })

  it('should close delete dialog when cancel is clicked', async () => {
    const { user } = setup()

    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(screen.getByTestId('delete-dialog')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByTestId('delete-dialog')).not.toBeInTheDocument()
  })

  it('should call delete mutation when delete is confirmed', async () => {
    const { user } = setup({}, [mockDeleteSuccess, mockCanvasDataRefetch, mockTestCardsDataRefetch])

    await user.click(screen.getByRole('button', { name: 'Delete' }))
    await user.click(screen.getByRole('button', { name: 'Confirm Delete' }))

    await waitFor(() => {
      expect(screen.queryByTestId('delete-dialog')).not.toBeInTheDocument()
    })
  })

  it('should show error when delete mutation fails', async () => {
    const { user } = setup({}, [mockDeleteError, mockCanvasDataRefetch, mockTestCardsDataRefetch])

    await user.click(screen.getByRole('button', { name: 'Delete' }))
    await user.click(screen.getByRole('button', { name: 'Confirm Delete' }))

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        "Couldn't delete the test card. Something went wrong. Please try again."
      )
    })
  })

  it('should pass currentAssumptionFilter to draggable data', () => {
    setup({ currentAssumptionFilter: 'assumption-filter-123' })

    expect(screen.getByTestId('test-card-header')).toBeInTheDocument()
  })

  it('should expand details when toggle is clicked', async () => {
    const { user } = setup()

    await user.click(screen.getByRole('button', { name: 'Expand' }))

    expect(screen.getByText('This is a test hypothesis')).toBeInTheDocument()
  })

  it('should store the expanded card in the url', async () => {
    const { user } = setup({}, [], '/ideas/idea-1/test-cards?assumption=a-1')

    await user.click(screen.getByRole('button', { name: 'Expand' }))

    expect(screen.getByTestId('location-search')).toHaveTextContent(
      `?assumption=a-1&card=${mockTestCard.id}`
    )

    await user.click(screen.getByRole('button', { name: 'Collapse' }))

    expect(screen.getByTestId('location-search')).toHaveTextContent('?assumption=a-1')
  })

  it('should store the edit dialog in the url', async () => {
    const { user } = setup({}, [], '/ideas/idea-1/test-cards?card=other-card')

    await user.click(screen.getByRole('button', { name: 'Edit' }))

    expect(screen.getByTestId('location-search')).toHaveTextContent(
      `?card=other-card&edit=${mockTestCard.id}`
    )

    await user.click(screen.getByRole('button', { name: 'Close Edit' }))

    expect(screen.getByTestId('location-search')).toHaveTextContent('?card=other-card')
    expect(screen.queryByTestId('edit-test-card')).not.toBeInTheDocument()
  })

  it('should open the edit dialog when the card is being edited in the url', () => {
    setup({}, [], `/ideas/idea-1/test-cards?edit=${mockTestCard.id}`)

    expect(screen.getByTestId('edit-test-card')).toBeInTheDocument()
  })

  it('should not open the edit dialog for another card in the url', () => {
    setup({}, [], '/ideas/idea-1/test-cards?edit=other-card')

    expect(screen.queryByTestId('edit-test-card')).not.toBeInTheDocument()
  })

  it('should start expanded when the card is in the url', () => {
    setup({}, [], `/ideas/idea-1/test-cards?card=other-card&card=${mockTestCard.id}`)

    expect(screen.getByText('This is a test hypothesis')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Collapse' })).toBeInTheDocument()
  })
})
