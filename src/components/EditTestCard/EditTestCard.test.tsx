import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { MockedProvider } from '@apollo/client/testing/react'
import type { MockedResponse } from '@apollo/client/testing'
import { GET_CANVAS_DATA, GET_TEST_CARDS_DATA } from '../../graphql/queries' // Added GET_TEST_CARDS_DATA
import { UPDATE_TEST_CARD } from '../../graphql/mutations'
import type { GetCanvasDataQueryResult, Assumption, TestCard as TestCardType } from 'graphql/types'
import type { ReactNode } from 'react'
import EditTestCard, { EditTestCardProps } from './EditTestCard'

// Define a type for the mocked Dialog props
type MockDialogProps = {
  children: ReactNode
  title: string
  onConfirm: () => void
  confirmDisabled?: boolean
  loading?: boolean
}

// Mock Dialog component
vi.mock('domains/core/components/Dialog', () => ({
  default: ({ children, title, onConfirm, confirmDisabled, loading }: MockDialogProps) => (
    <div data-testid="mock-dialog">
      <h1>{title}</h1>
      <div>{children}</div>
      <button
        onClick={onConfirm}
        disabled={confirmDisabled || loading}
        data-testid="confirm-button"
      >
        Confirm
      </button>
    </div>
  ),
}))

const mockOnClose = vi.fn()

const mockExistingTestCard: TestCardType = {
  __typename: 'TestCard',
  id: 'tc-existing-1',
  description: 'Existing Description',
  hypothesis: 'Existing Hypothesis',
  method: 'Existing Method',
  criteria: 'Existing Criteria',
  successCriteria: 'Existing Success Criteria',
  targetAudience: 'Existing Audience',
  dueDate: '2026-04-15',
  cost: 100.75,
  status: 'defined', // or any other status
  position: 0,
  assumptionId: 'assumption-1',
  results: null,
  learning: null,
  notes: [],
}

const mockAssumptions: Assumption[] = [
  {
    __typename: 'Assumption',
    id: 'assumption-1',
    description: 'Assumption 1',
    status: 'NoEvidence',
    position: 0,
    canvasSectionId: 's1',
    testCards: [mockExistingTestCard], // Link test card to assumption
    notes: [],
    facts: [],
  },
  {
    __typename: 'Assumption',
    id: 'assumption-2',
    description: 'Assumption 2',
    status: 'NoEvidence',
    position: 1,
    canvasSectionId: 's1',
    testCards: [],
    notes: [],
    facts: [],
  },
]

const mockCanvasData: GetCanvasDataQueryResult = {
  canvas: {
    __typename: 'Canvas',
    id: 'default-canvas',
    sections: [
      {
        __typename: 'CanvasSection',
        id: 's1',
        name: 'Section 1',
        content: null,
        canvasId: 'default-canvas',
        assumptions: mockAssumptions,
      },
    ],
  },
}

const getCanvasDataMock = {
  request: {
    query: GET_CANVAS_DATA,
    variables: { id: 'default-canvas' },
  },
  result: {
    data: mockCanvasData,
  },
}

const getTestCardsDataMock = (
  assumptionId: string | null
): MockedResponse<Record<string, unknown>, Record<string, unknown>> => ({
  request: {
    query: GET_TEST_CARDS_DATA, // Use the actual imported query
    variables: { assumptionId, includeAssumption: !!assumptionId, canvasId: 'default-canvas' },
  },
  result: {
    data: {
      testCards: assumptionId === mockExistingTestCard.assumptionId ? [mockExistingTestCard] : [],
      assumption: assumptionId
        ? {
            __typename: 'Assumption',
            id: assumptionId,
            description: `Assumption ${assumptionId.slice(-1)}`,
          }
        : null,
    },
  },
})

// Use MockedResponse for the mocks array type.
// Using Record<string, unknown> for TData and TVariables for better type safety than `any`.
const setup = (
  props?: Partial<EditTestCardProps>,
  mocks: ReadonlyArray<MockedResponse<Record<string, unknown>, Record<string, unknown>>> = [
    getCanvasDataMock,
  ]
) => {
  const user = userEvent.setup()
  const defaultTestProps: EditTestCardProps = {
    onClose: mockOnClose,
    testCard: mockExistingTestCard,
    ...props,
  }
  return {
    user,
    ...render(
      <MockedProvider mocks={mocks}>
        <EditTestCard {...defaultTestProps} />
      </MockedProvider>
    ),
  }
}

describe('EditTestCard', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let consoleErrorSpy: any
  beforeAll(() => {
    // Spy on console.error and provide a mock implementation to silence it for these tests
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterAll(() => {
    // Restore the original console.error
    consoleErrorSpy.mockRestore()
  })

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders the dialog with "Edit Test Card" title and form fields populated', async () => {
    setup()

    expect(screen.getByTestId('mock-dialog')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Edit Test Card/i })).toBeInTheDocument()

    // Check for form fields with existing values
    expect(screen.getByLabelText(/Test Card Name \/ Description/i)).toHaveValue(
      mockExistingTestCard.description
    )
    expect(screen.getByLabelText(/Hypothesis/i)).toHaveValue(mockExistingTestCard.hypothesis)
    expect(screen.getByLabelText(/Method/i)).toHaveValue(mockExistingTestCard.method)
    expect(screen.getByLabelText(/Success Criteria/i)).toHaveValue(
      mockExistingTestCard.successCriteria
    )
    expect(screen.getByLabelText(/Measurement Criteria/i)).toHaveValue(
      mockExistingTestCard.criteria
    )
    expect(screen.getByLabelText(/Target Audience/i)).toHaveValue(
      mockExistingTestCard.targetAudience
    )
    expect(screen.getByLabelText(/Due Date/i)).toHaveValue(mockExistingTestCard.dueDate)
    expect(screen.getByLabelText(/Estimated Cost/i)).toHaveValue(mockExistingTestCard.cost)

    // Assumption field should be present and editable so users can relink the card
    const assumptionSelect = screen.getByRole('combobox', { name: /Link to Assumption/i })
    expect(assumptionSelect).toBeInTheDocument()

    // Wait for assumptions to load and check displayed value and that select is enabled
    await waitFor(() => {
      expect(assumptionSelect).toHaveTextContent(/Assumption 1/i) // Displayed text of selected assumption
    })
    expect(assumptionSelect).not.toHaveAttribute('aria-disabled', 'true')

    // Confirm button should be enabled initially if form is valid
    expect(screen.getByTestId('confirm-button')).toBeEnabled()
  })

  it('updates form fields and enables confirm button', async () => {
    const { user } = setup()

    const descriptionInput = screen.getByLabelText(/Test Card Name \/ Description/i)
    await user.clear(descriptionInput)
    await user.type(descriptionInput, 'Updated Description')
    expect(descriptionInput).toHaveValue('Updated Description')

    // Confirm button should still be enabled as other required fields are filled
    expect(screen.getByTestId('confirm-button')).toBeEnabled()

    // Clear a required field to disable confirm button
    const hypothesisInput = screen.getByLabelText(/Hypothesis/i)
    await user.clear(hypothesisInput)
    expect(hypothesisInput).toHaveValue('')
    expect(screen.getByTestId('confirm-button')).toBeDisabled()
  })

  it('calls UPDATE_TEST_CARD mutation with correct variables and closes on successful submission', async () => {
    const updatedDescription = 'Updated Test Description via Mutation'
    const updatedHypothesis = 'Updated Hypothesis via Mutation'

    const mockMutationResultFn = vi.fn(() => ({
      data: {
        updateTestCard: {
          ...mockExistingTestCard,
          description: updatedDescription,
          hypothesis: updatedHypothesis,
        },
      },
    }))

    // Mock for the main mutation
    const updateTestCardMutationMock = {
      request: {
        query: UPDATE_TEST_CARD,
        variables: {
          id: mockExistingTestCard.id,
          input: {
            assumptionId: mockExistingTestCard.assumptionId,
            description: updatedDescription,
            hypothesis: updatedHypothesis,
            method: mockExistingTestCard.method,
            criteria: mockExistingTestCard.criteria,
            successCriteria: mockExistingTestCard.successCriteria,
            targetAudience: mockExistingTestCard.targetAudience,
            dueDate: mockExistingTestCard.dueDate,
            cost: mockExistingTestCard.cost,
          },
        },
      },
      // Using an inline function that calls mockMutationResultFn
      // to ensure it's directly tied to this mock's resolution.
      result: () => {
        mockMutationResultFn() // Call the spy
        return {
          // Return the actual data
          data: {
            updateTestCard: {
              ...mockExistingTestCard,
              description: updatedDescription,
              hypothesis: updatedHypothesis,
            },
          },
        }
      },
    }

    // Mocks for refetch queries after successful mutation
    // Note: GET_TEST_CARDS_DATA import is missing, this is a placeholder logic
    const refetchCanvasData = { ...getCanvasDataMock } // Re-fetch canvas data
    const refetchTestCards = getTestCardsDataMock(mockExistingTestCard.assumptionId)
    // getTestCardsDataMock now directly uses the imported GET_TEST_CARDS_DATA

    const { user } = setup({}, [
      getCanvasDataMock, // Initial load
      updateTestCardMutationMock, // The update action
      refetchCanvasData, // Refetch 1
      refetchTestCards, // Refetch 2
    ])

    // Edit form fields
    const descriptionInput = screen.getByLabelText(/Test Card Name \/ Description/i)
    await user.clear(descriptionInput)
    await user.type(descriptionInput, updatedDescription)

    const hypothesisInput = screen.getByLabelText(/Hypothesis/i)
    await user.clear(hypothesisInput)
    await user.type(hypothesisInput, updatedHypothesis)

    // Click confirm
    const confirmButton = screen.getByTestId('confirm-button')
    expect(confirmButton).toBeEnabled()
    await user.click(confirmButton)

    // Wait for the mutation mock's result function to be called
    await waitFor(() => {
      expect(mockMutationResultFn).toHaveBeenCalled()
    })
    // Then, check if onClose was called (which happens after successful mutation)
    expect(mockOnClose).toHaveBeenCalledTimes(1)
  })

  describe('Error Handling', () => {
    it('displays an error message if assumption loading fails', async () => {
      const assumptionErrorMock = {
        request: { query: GET_CANVAS_DATA, variables: { id: 'default-canvas' } },
        error: new Error('Failed to load assumptions'),
      }
      setup({}, [assumptionErrorMock])

      expect(
        await screen.findByText(/Error loading assumptions: Failed to load assumptions/i)
      ).toBeInTheDocument()
    })

    it('displays an error message if test card update fails', async () => {
      const updateError = new Error('Failed to update test card')
      const updateTestCardErrorMock = {
        request: {
          query: UPDATE_TEST_CARD,
          variables: {
            id: mockExistingTestCard.id,
            input: {
              assumptionId: mockExistingTestCard.assumptionId,
              description: mockExistingTestCard.description,
              hypothesis: mockExistingTestCard.hypothesis,
              method: mockExistingTestCard.method,
              criteria: mockExistingTestCard.criteria,
              successCriteria: mockExistingTestCard.successCriteria,
              targetAudience: mockExistingTestCard.targetAudience,
              dueDate: mockExistingTestCard.dueDate,
              cost: mockExistingTestCard.cost,
            },
          },
        },
        error: updateError,
      }

      // Setup with all necessary mocks for this test scenario
      const { user } = setup({}, [getCanvasDataMock, updateTestCardErrorMock])

      // Attempt to submit (form should be valid with initial props)
      // Wait for the button to be enabled, ensuring loading states are resolved
      const confirmButton = screen.getByTestId('confirm-button')
      await waitFor(() => expect(confirmButton).toBeEnabled())
      await user.click(confirmButton)

      // Explicitly wait for the error message to appear
      await waitFor(() => {
        expect(
          screen.getByText(/Error updating test card: Failed to update test card/i)
        ).toBeInTheDocument()
      })
      expect(mockOnClose).not.toHaveBeenCalled()
    })
  })
})
