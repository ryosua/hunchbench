import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MockedProvider, type MockedProviderProps } from '@apollo/client/testing/react'
import { describe, it, expect } from 'vitest'
import TestCardNotes from './TestCardNotes'
import {
  CREATE_TEST_CARD_NOTE,
  DELETE_TEST_CARD_NOTE,
  UPDATE_TEST_CARD_NOTE,
} from '../../graphql/mutations'
import { GET_CANVAS_DATA, GET_TEST_CARDS_DATA } from '../../graphql/queries'
import type { TestCard } from '../../graphql/types'

const DATE_TIME_FORMAT: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
}

const baseTestCard: TestCard = {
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

const getCanvasDataMock = {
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

const getTestCardsDataMock = {
  request: {
    query: GET_TEST_CARDS_DATA,
    variables: {
      assumptionId: 'assumption-1',
      includeAssumption: true,
      canvasId: 'default-canvas',
    },
  },
  result: {
    data: {
      testCards: [],
      assumption: {
        __typename: 'Assumption',
        id: 'assumption-1',
        description: 'Assumption 1',
      },
    },
  },
}

const renderWithMocks = (testCard: TestCard, mocks: MockedProviderProps['mocks']) => {
  return render(
    <MockedProvider mocks={mocks}>
      <TestCardNotes testCard={testCard} canvasId="default-canvas" />
    </MockedProvider>
  )
}

describe('TestCardNotes', () => {
  it('renders empty state when there are no notes', () => {
    renderWithMocks(baseTestCard, [getCanvasDataMock, getTestCardsDataMock])

    expect(screen.getByText('No notes yet.')).toBeInTheDocument()
  })

  it('displays created datetime without seconds for a note', () => {
    const createdAt = '2026-04-08T10:30:45.000Z'
    const testCardWithNotes: TestCard = {
      ...baseTestCard,
      notes: [
        {
          __typename: 'TestCardNote',
          id: 'note-1',
          content: 'Note with timestamp',
          createdAt,
          updatedAt: createdAt,
          testCardId: 'test-card-1',
        },
      ],
    }

    renderWithMocks(testCardWithNotes, [getCanvasDataMock, getTestCardsDataMock])

    const expectedText = `Created: ${new Date(createdAt).toLocaleString(undefined, DATE_TIME_FORMAT)}`
    expect(screen.getByText(expectedText)).toBeInTheDocument()
    // Seconds (45) should not appear in the formatted output
    expect(expectedText).not.toMatch(/:45/)
  })

  it('displays edited datetime when a note has been updated', () => {
    const createdAt = '2026-04-08T10:30:00.000Z'
    const updatedAt = '2026-04-09T11:45:00.000Z'
    const testCardWithNotes: TestCard = {
      ...baseTestCard,
      notes: [
        {
          __typename: 'TestCardNote',
          id: 'note-1',
          content: 'Edited note',
          createdAt,
          updatedAt,
          testCardId: 'test-card-1',
        },
      ],
    }

    renderWithMocks(testCardWithNotes, [getCanvasDataMock, getTestCardsDataMock])

    const timestamps = screen.getByText(
      (_, element) =>
        element?.textContent ===
        `Created: ${new Date(createdAt).toLocaleString(
          undefined,
          DATE_TIME_FORMAT
        )} \u00b7 Edited: ${new Date(updatedAt).toLocaleString(undefined, DATE_TIME_FORMAT)}`
    )
    expect(timestamps).toBeInTheDocument()
  })

  it('adds a new note', async () => {
    const user = userEvent.setup()
    const createNoteMock = {
      request: {
        query: CREATE_TEST_CARD_NOTE,
        variables: {
          input: {
            testCardId: 'test-card-1',
            content: 'New note content',
          },
        },
      },
      result: {
        data: {
          createTestCardNote: {
            __typename: 'TestCardNote',
            id: 'note-1',
            content: 'New note content',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            testCardId: 'test-card-1',
          },
        },
      },
    }

    renderWithMocks(baseTestCard, [createNoteMock, getCanvasDataMock, getTestCardsDataMock])

    const noteInput = screen.getByRole('textbox', { name: 'Add note' })
    await user.type(noteInput, 'New note content')
    await user.click(screen.getByRole('button', { name: 'Add Note' }))

    await waitFor(() => {
      expect(noteInput).toHaveValue('')
    })
  })

  it('updates a note and exits edit mode', async () => {
    const user = userEvent.setup()
    const testCardWithNotes: TestCard = {
      ...baseTestCard,
      notes: [
        {
          __typename: 'TestCardNote',
          id: 'note-1',
          content: 'Existing note',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          testCardId: 'test-card-1',
        },
      ],
    }

    const updateNoteMock = {
      request: {
        query: UPDATE_TEST_CARD_NOTE,
        variables: {
          id: 'note-1',
          input: {
            content: 'Updated note',
          },
        },
      },
      result: {
        data: {
          updateTestCardNote: {
            __typename: 'TestCardNote',
            id: 'note-1',
            content: 'Updated note',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            testCardId: 'test-card-1',
          },
        },
      },
    }

    renderWithMocks(testCardWithNotes, [updateNoteMock, getCanvasDataMock, getTestCardsDataMock])

    await user.click(screen.getByRole('button', { name: 'Edit note' }))
    const editInput = screen.getByRole('textbox', { name: 'Edit note' })
    await user.clear(editInput)
    await user.type(editInput, 'Updated note')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(screen.queryByRole('textbox', { name: 'Edit note' })).not.toBeInTheDocument()
    })
  })

  it('deletes a note', async () => {
    const user = userEvent.setup()
    const testCardWithNotes: TestCard = {
      ...baseTestCard,
      notes: [
        {
          __typename: 'TestCardNote',
          id: 'note-1',
          content: 'Existing note',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          testCardId: 'test-card-1',
        },
      ],
    }

    const deleteNoteMock = {
      request: {
        query: DELETE_TEST_CARD_NOTE,
        variables: {
          id: 'note-1',
        },
      },
      result: {
        data: {
          deleteTestCardNote: {
            __typename: 'TestCardNote',
            id: 'note-1',
            testCardId: 'test-card-1',
          },
        },
      },
    }

    renderWithMocks(testCardWithNotes, [deleteNoteMock, getCanvasDataMock, getTestCardsDataMock])

    await user.click(screen.getByRole('button', { name: 'Delete note' }))

    await waitFor(() => {
      expect(screen.getByText('Existing note')).toBeInTheDocument()
    })
  })
})
