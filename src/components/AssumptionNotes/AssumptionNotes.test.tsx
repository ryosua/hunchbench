import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MockedProvider, type MockedProviderProps } from '@apollo/client/testing/react'
import { describe, it, expect, vi } from 'vitest'
import AssumptionNotes from './AssumptionNotes'
import {
  CREATE_ASSUMPTION_NOTE,
  DELETE_ASSUMPTION_NOTE,
  UPDATE_ASSUMPTION_NOTE,
} from '../../graphql/mutations'
import { GET_CANVAS_DATA } from '../../graphql/queries'
import type { Assumption } from '../../graphql/types'

const DATE_TIME_FORMAT: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
}

const baseAssumption: Assumption = {
  __typename: 'Assumption',
  id: 'assumption-1',
  description: 'Users need this feature',
  status: 'NoEvidence',
  position: 0,
  canvasSectionId: 'section-1',
  testCards: [],
  notes: [],
  facts: [],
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

const renderWithMocks = (
  assumption: Assumption,
  mocks: MockedProviderProps['mocks'],
  onClose = vi.fn()
) => {
  return {
    onClose,
    ...render(
      <MockedProvider mocks={mocks}>
        <AssumptionNotes
          assumption={assumption}
          canvasId="default-canvas"
          open={true}
          onClose={onClose}
        />
      </MockedProvider>
    ),
  }
}

describe('AssumptionNotes', () => {
  it('renders empty state when there are no notes', () => {
    renderWithMocks(baseAssumption, [getCanvasDataMock])

    expect(screen.getByText('No notes yet.')).toBeInTheDocument()
  })

  it('renders the dialog title with assumption description', () => {
    renderWithMocks(baseAssumption, [getCanvasDataMock])

    expect(screen.getByText('Notes for: Users need this feature')).toBeInTheDocument()
  })

  it('renders existing notes', () => {
    const assumptionWithNotes: Assumption = {
      ...baseAssumption,
      notes: [
        {
          __typename: 'AssumptionNote',
          id: 'note-1',
          content: 'This is a note',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          assumptionId: 'assumption-1',
        },
      ],
    }

    renderWithMocks(assumptionWithNotes, [getCanvasDataMock])

    expect(screen.getByText('This is a note')).toBeInTheDocument()
    expect(screen.queryByText('No notes yet.')).not.toBeInTheDocument()
  })

  it('disables Add Note button when input is empty', () => {
    renderWithMocks(baseAssumption, [getCanvasDataMock])

    expect(screen.getByRole('button', { name: 'Add Note' })).toBeDisabled()
  })

  it('enables Add Note button when input has content', async () => {
    const user = userEvent.setup()
    renderWithMocks(baseAssumption, [getCanvasDataMock])

    await user.type(screen.getByRole('textbox', { name: 'Add note' }), 'Some content')

    expect(screen.getByRole('button', { name: 'Add Note' })).toBeEnabled()
  })

  it('adds a new note', async () => {
    const user = userEvent.setup()
    const createNoteMock = {
      request: {
        query: CREATE_ASSUMPTION_NOTE,
        variables: {
          input: {
            assumptionId: 'assumption-1',
            content: 'New note content',
          },
        },
      },
      result: {
        data: {
          createAssumptionNote: {
            __typename: 'AssumptionNote',
            id: 'note-1',
            content: 'New note content',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            assumptionId: 'assumption-1',
          },
        },
      },
    }

    renderWithMocks(baseAssumption, [createNoteMock, getCanvasDataMock])

    const noteInput = screen.getByRole('textbox', { name: 'Add note' })
    await user.type(noteInput, 'New note content')
    await user.click(screen.getByRole('button', { name: 'Add Note' }))

    await waitFor(() => {
      expect(noteInput).toHaveValue('')
    })
  })

  it('enters edit mode when edit button is clicked', async () => {
    const user = userEvent.setup()
    const assumptionWithNotes: Assumption = {
      ...baseAssumption,
      notes: [
        {
          __typename: 'AssumptionNote',
          id: 'note-1',
          content: 'Existing note',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          assumptionId: 'assumption-1',
        },
      ],
    }

    renderWithMocks(assumptionWithNotes, [getCanvasDataMock])

    await user.click(screen.getByRole('button', { name: 'Edit note' }))

    expect(screen.getByRole('textbox', { name: 'Edit note' })).toHaveValue('Existing note')
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
  })

  it('cancels editing and returns to view mode', async () => {
    const user = userEvent.setup()
    const assumptionWithNotes: Assumption = {
      ...baseAssumption,
      notes: [
        {
          __typename: 'AssumptionNote',
          id: 'note-1',
          content: 'Existing note',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          assumptionId: 'assumption-1',
        },
      ],
    }

    renderWithMocks(assumptionWithNotes, [getCanvasDataMock])

    await user.click(screen.getByRole('button', { name: 'Edit note' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('textbox', { name: 'Edit note' })).not.toBeInTheDocument()
    expect(screen.getByText('Existing note')).toBeInTheDocument()
  })

  it('updates a note and exits edit mode', async () => {
    const user = userEvent.setup()
    const assumptionWithNotes: Assumption = {
      ...baseAssumption,
      notes: [
        {
          __typename: 'AssumptionNote',
          id: 'note-1',
          content: 'Existing note',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          assumptionId: 'assumption-1',
        },
      ],
    }

    const updateNoteMock = {
      request: {
        query: UPDATE_ASSUMPTION_NOTE,
        variables: {
          id: 'note-1',
          input: {
            content: 'Updated note',
          },
        },
      },
      result: {
        data: {
          updateAssumptionNote: {
            __typename: 'AssumptionNote',
            id: 'note-1',
            content: 'Updated note',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            assumptionId: 'assumption-1',
          },
        },
      },
    }

    renderWithMocks(assumptionWithNotes, [updateNoteMock, getCanvasDataMock])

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
    const assumptionWithNotes: Assumption = {
      ...baseAssumption,
      notes: [
        {
          __typename: 'AssumptionNote',
          id: 'note-1',
          content: 'Existing note',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          assumptionId: 'assumption-1',
        },
      ],
    }

    const deleteNoteMock = {
      request: {
        query: DELETE_ASSUMPTION_NOTE,
        variables: {
          id: 'note-1',
        },
      },
      result: {
        data: {
          deleteAssumptionNote: {
            __typename: 'AssumptionNote',
            id: 'note-1',
            assumptionId: 'assumption-1',
          },
        },
      },
    }

    renderWithMocks(assumptionWithNotes, [deleteNoteMock, getCanvasDataMock])

    await user.click(screen.getByRole('button', { name: 'Delete note' }))

    await waitFor(() => {
      expect(screen.getByText('Existing note')).toBeInTheDocument()
    })
  })

  it('displays created datetime without seconds for a note', () => {
    const createdAt = '2026-04-08T10:30:45.000Z'
    const assumptionWithNotes: Assumption = {
      ...baseAssumption,
      notes: [
        {
          __typename: 'AssumptionNote',
          id: 'note-1',
          content: 'Note with timestamp',
          createdAt,
          updatedAt: createdAt,
          assumptionId: 'assumption-1',
        },
      ],
    }

    renderWithMocks(assumptionWithNotes, [getCanvasDataMock])

    const expectedText = `Created: ${new Date(createdAt).toLocaleString(undefined, DATE_TIME_FORMAT)}`
    expect(screen.getByText(expectedText)).toBeInTheDocument()
    // Seconds (45) should not appear in the formatted output
    expect(expectedText).not.toMatch(/:45/)
  })

  it('displays edited datetime when a note has been updated', () => {
    const createdAt = '2026-04-08T10:30:00.000Z'
    const updatedAt = '2026-04-09T11:45:00.000Z'
    const assumptionWithNotes: Assumption = {
      ...baseAssumption,
      notes: [
        {
          __typename: 'AssumptionNote',
          id: 'note-1',
          content: 'Edited note',
          createdAt,
          updatedAt,
          assumptionId: 'assumption-1',
        },
      ],
    }

    renderWithMocks(assumptionWithNotes, [getCanvasDataMock])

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

  it('renders multiple notes', () => {
    const assumptionWithMultipleNotes: Assumption = {
      ...baseAssumption,
      notes: [
        {
          __typename: 'AssumptionNote',
          id: 'note-1',
          content: 'First note',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          assumptionId: 'assumption-1',
        },
        {
          __typename: 'AssumptionNote',
          id: 'note-2',
          content: 'Second note',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          assumptionId: 'assumption-1',
        },
      ],
    }

    renderWithMocks(assumptionWithMultipleNotes, [getCanvasDataMock])

    expect(screen.getByText('First note')).toBeInTheDocument()
    expect(screen.getByText('Second note')).toBeInTheDocument()
  })
})
