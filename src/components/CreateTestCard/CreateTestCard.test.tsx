import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { MockedProvider } from '@apollo/client/testing/react'
import { InMemoryCache } from '@apollo/client'
import { GET_CANVAS_DATA, GET_TEST_CARDS_DATA } from 'graphql/queries'
import { CREATE_TEST_CARD, getTestCardsVariables } from 'graphql/mutations'
import type { GetCanvasDataQueryResult, Assumption } from 'graphql/types'
import CreateTestCard, { CreateTestCardProps } from './CreateTestCard'

vi.mock('domains/core/components/Dialog', () => ({
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  default: ({ children, title, onConfirm, confirmDisabled, loading }: any) => (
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

const mockAssumptions: Assumption[] = [
  {
    __typename: 'Assumption',
    id: 'assumption-1',
    description: 'Assumption 1',
    status: 'NoEvidence',
    position: 0,
    canvasSectionId: 's1',
    testCards: [],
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

type MockedProviderParams = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  mocks: any
}

const mocks = (createError = false) => {
  const canvasDataMock = {
    request: {
      query: GET_CANVAS_DATA,
      variables: { id: 'default-canvas' },
    },
    result: {
      data: mockCanvasData,
    },
  }

  const createTestCardMock = {
    request: {
      query: CREATE_TEST_CARD,
      variables: {
        input: {
          description: 'Test Desc',
          hypothesis: 'Test Hypo',
          method: 'Test Method',
          criteria: 'Test Criteria',
          successCriteria: 'Test Success',
          targetAudience: 'Test Audience',
          dueDate: '2026-04-15',
          cost: 50.5,
          assumptionId: 'assumption-1',
          status: 'defined',
        },
      },
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    result: (request: any) => {
      if (createError) {
        return { errors: [new Error('Failed to create')] }
      }
      return {
        data: {
          createTestCard: {
            id: 'tc-1',
            description: request.variables?.input.description,
            position: 0,
          },
        },
      }
    },
  }

  return [canvasDataMock, createTestCardMock]
}

const setup = ({ mocks }: MockedProviderParams, props?: Partial<CreateTestCardProps>) => {
  const defaultProps = {
    isOpen: true,
    onClose: mockOnClose,
  }
  return render(
    <MockedProvider mocks={mocks}>
      <CreateTestCard {...defaultProps} {...props} />
    </MockedProvider>
  )
}

const user = userEvent.setup()

describe('CreateTestCard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders the dialog with form fields', async () => {
    setup({ mocks: mocks() })

    expect(screen.getByTestId('mock-dialog')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Create Test Card/i })).toBeInTheDocument()

    // Check for required fields
    expect(screen.getByLabelText(/Test Card Name \/ Description/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/Hypothesis/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/Method/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/Success Criteria/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/Measurement Criteria/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/Link to Assumption/i)).toBeInTheDocument()

    // Check for optional fields
    expect(screen.getByLabelText(/Target Audience/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/Due Date/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/Estimated Cost/i)).toBeInTheDocument()

    // Confirm button should be initially disabled
    expect(screen.getByTestId('confirm-button')).toBeDisabled()
  })

  it('loads and displays assumptions in the dropdown', async () => {
    setup({ mocks: mocks() })

    // Wait for assumptions to load (combobox should become enabled)
    await waitFor(() => {
      expect(screen.getByRole('combobox', { name: /Link to Assumption/i })).not.toHaveAttribute(
        'aria-disabled'
      )
    })

    // Open the dropdown
    await user.click(screen.getByRole('combobox', { name: /Link to Assumption/i }))

    // Check if assumptions are rendered as options
    // Use findByRole which includes waitFor
    expect(await screen.findByRole('option', { name: /Assumption 1/i })).toBeInTheDocument()
    expect(await screen.findByRole('option', { name: /Assumption 2/i })).toBeInTheDocument()
  })

  it('pre-selects assumption if initialAssumptionId is provided', async () => {
    const { container } = setup({ mocks: mocks() }, { initialAssumptionId: 'assumption-2' })

    // Wait for assumptions to load and check the value
    await waitFor(() => {
      // The value is usually on the hidden input associated with the Select
      const hiddenInput = container.querySelector('input[value="assumption-2"]')
      expect(hiddenInput).toBeInTheDocument()
      // Check the displayed text (might need adjustment based on MUI implementation)
      expect(screen.getByText(/Assumption 2/i)).toBeInTheDocument()
    })
  })

  it('enables confirm button only when all required fields are filled', async () => {
    setup({ mocks: mocks() })

    const confirmButton = screen.getByTestId('confirm-button')
    expect(confirmButton).toBeDisabled()

    // Fill required fields
    await user.type(screen.getByLabelText(/Test Card Name \/ Description/i), 'Test Desc')
    await user.type(screen.getByLabelText(/Hypothesis/i), 'Test Hypo')
    await user.type(screen.getByLabelText(/Method/i), 'Test Method')
    await user.type(screen.getByLabelText(/Success Criteria/i), 'Test Success')
    await user.type(screen.getByLabelText(/Measurement Criteria/i), 'Test Criteria')

    // Still disabled because assumption is missing
    expect(confirmButton).toBeDisabled()

    // Wait for assumptions to load
    await waitFor(() => {
      expect(screen.getByRole('combobox', { name: /Link to Assumption/i })).not.toHaveAttribute(
        'aria-disabled'
      )
    })
    // Select an assumption
    await user.click(screen.getByRole('combobox', { name: /Link to Assumption/i }))
    await user.click(await screen.findByRole('option', { name: /Assumption 1/i }))

    // Now it should be enabled
    expect(confirmButton).toBeEnabled()
  })

  it('calls mutation with correct variables and onClose on successful submission', async () => {
    const createMutationMock = {
      request: {
        query: CREATE_TEST_CARD,
        variables: {
          input: {
            description: 'Test Desc',
            hypothesis: 'Test Hypo',
            method: 'Test Method',
            criteria: 'Test Criteria',
            successCriteria: 'Test Success',
            targetAudience: 'Test Audience',
            dueDate: '2026-04-15',
            cost: 50.5,
            assumptionId: 'assumption-1',
            status: 'defined',
          },
        },
      },
      result: {
        data: {
          createTestCard: {
            __typename: 'TestCard',
            id: 'tc-1',
            description: 'Test Desc',
            hypothesis: 'Test Hypo',
            method: 'Test Method',
            criteria: 'Test Criteria',
            successCriteria: 'Test Success',
            targetAudience: 'Test Audience',
            dueDate: '2026-04-15',
            cost: 50.5,
            status: 'defined',
            position: 0,
            results: null,
            learning: null,
            assumptionId: 'assumption-1',
          },
        },
      },
    }

    const refetchCanvasDataMock = {
      request: {
        query: GET_CANVAS_DATA,
        variables: { id: 'default-canvas' },
      },
      result: {
        data: mockCanvasData,
      },
    }

    const refetchTestCardsDataMock = {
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

    render(
      <MockedProvider
        mocks={[mocks()[0], createMutationMock, refetchCanvasDataMock, refetchTestCardsDataMock]}
      >
        <CreateTestCard isOpen onClose={mockOnClose} />
      </MockedProvider>
    )

    // Fill form
    await user.type(screen.getByLabelText(/Test Card Name \/ Description/i), 'Test Desc')
    await user.type(screen.getByLabelText(/Hypothesis/i), 'Test Hypo')
    await user.type(screen.getByLabelText(/Method/i), 'Test Method')
    await user.type(screen.getByLabelText(/Success Criteria/i), 'Test Success')
    await user.type(screen.getByLabelText(/Measurement Criteria/i), 'Test Criteria')
    await user.type(screen.getByLabelText(/Target Audience/i), 'Test Audience')
    fireEvent.change(screen.getByLabelText(/Due Date/i), { target: { value: '2026-04-15' } })
    await user.type(screen.getByLabelText(/Estimated Cost/i), '50.50')

    // Wait for assumptions to load
    await waitFor(() => {
      expect(screen.getByRole('combobox', { name: /Link to Assumption/i })).not.toHaveAttribute(
        'aria-disabled'
      )
    })
    // Select an assumption
    await user.click(screen.getByRole('combobox', { name: /Link to Assumption/i }))
    await user.click(await screen.findByRole('option', { name: /Assumption 1/i }))

    // Click confirm
    const confirmButton = screen.getByTestId('confirm-button')
    expect(confirmButton).toBeEnabled()
    await user.click(confirmButton)

    // Wait for mutation to resolve and check if onClose was called
    await waitFor(() => {
      expect(mockOnClose).toHaveBeenCalledTimes(1)
    })
  })

  it('drops the cached unfiltered board so a card created under a filter is not missed', async () => {
    const cache = new InMemoryCache()
    cache.writeQuery({
      query: GET_TEST_CARDS_DATA,
      variables: getTestCardsVariables(null),
      data: { testCards: [] },
    })

    const createMutationMock = {
      request: {
        query: CREATE_TEST_CARD,
        variables: {
          input: {
            description: 'Test Desc',
            hypothesis: 'Test Hypo',
            method: 'Test Method',
            criteria: 'Test Criteria',
            successCriteria: 'Test Success',
            targetAudience: '',
            dueDate: null,
            cost: null,
            assumptionId: 'assumption-1',
            status: 'defined',
          },
        },
      },
      result: {
        data: {
          createTestCard: {
            id: 'tc-1',
            description: 'Test Desc',
            successCriteria: 'Test Success',
            results: null,
            learning: null,
            status: 'defined',
            assumptionId: 'assumption-1',
          },
        },
      },
    }

    const refetchFilteredMock = {
      request: {
        query: GET_TEST_CARDS_DATA,
        variables: getTestCardsVariables('assumption-1'),
      },
      result: { data: { testCards: [], assumption: null } },
    }

    render(
      <MockedProvider
        mocks={[mocks()[0], createMutationMock, mocks()[0], refetchFilteredMock]}
        cache={cache}
      >
        <CreateTestCard isOpen onClose={mockOnClose} initialAssumptionId="assumption-1" />
      </MockedProvider>
    )

    expect(
      cache.readQuery({ query: GET_TEST_CARDS_DATA, variables: getTestCardsVariables(null) })
    ).not.toBeNull()

    await user.type(screen.getByLabelText(/Test Card Name \/ Description/i), 'Test Desc')
    await user.type(screen.getByLabelText(/Hypothesis/i), 'Test Hypo')
    await user.type(screen.getByLabelText(/Method/i), 'Test Method')
    await user.type(screen.getByLabelText(/Success Criteria/i), 'Test Success')
    await user.type(screen.getByLabelText(/Measurement Criteria/i), 'Test Criteria')

    await waitFor(() => {
      expect(screen.getByRole('combobox', { name: /Link to Assumption/i })).not.toHaveAttribute(
        'aria-disabled'
      )
    })

    await user.click(screen.getByTestId('confirm-button'))

    await waitFor(() => {
      expect(mockOnClose).toHaveBeenCalledTimes(1)
    })

    expect(
      cache.readQuery({ query: GET_TEST_CARDS_DATA, variables: getTestCardsVariables(null) })
    ).toBeNull()
  })

  describe('errors', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let consoleErrorSpy: any
    beforeAll(() => {
      // Spy on console.error and provide a mock implementation to silence it for this test
      consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    })

    afterAll(() => {
      // Restore the original console.error
      consoleErrorSpy.mockRestore()
    })

    it('displays an error message if assumption loading fails', async () => {
      const errorMocks = [
        {
          request: { query: GET_CANVAS_DATA, variables: { id: 'default-canvas' } },
          error: new Error('Failed to load assumptions'),
        },
      ]
      setup({ mocks: errorMocks })

      await waitFor(() => {
        expect(
          screen.getByText(/Error loading assumptions: Failed to load assumptions/i)
        ).toBeInTheDocument()
      })
    })

    it('displays an error message if test card creation fails', async () => {
      const errorMutationMock = {
        request: {
          query: CREATE_TEST_CARD,
          variables: {
            input: {
              description: 'Test Desc',
              hypothesis: 'Test Hypo',
              method: 'Test Method',
              criteria: 'Test Criteria',
              successCriteria: 'Test Success',
              targetAudience: '',
              dueDate: null,
              cost: null,
              assumptionId: 'assumption-1',
              status: 'defined',
            },
          },
        },
        error: new Error('Failed to create test card'), // Simulate network/server error
      }
      setup({ mocks: [mocks()[0], errorMutationMock] })

      // Fill required form fields
      await user.type(screen.getByLabelText(/Test Card Name \/ Description/i), 'Test Desc')
      await user.type(screen.getByLabelText(/Hypothesis/i), 'Test Hypo')
      await user.type(screen.getByLabelText(/Method/i), 'Test Method')
      await user.type(screen.getByLabelText(/Success Criteria/i), 'Test Success')
      await user.type(screen.getByLabelText(/Measurement Criteria/i), 'Test Criteria')

      // Wait for assumptions to load
      await waitFor(() => {
        expect(screen.getByRole('combobox', { name: /Link to Assumption/i })).not.toHaveAttribute(
          'aria-disabled'
        )
      })
      // Select an assumption
      await user.click(screen.getByRole('combobox', { name: /Link to Assumption/i }))
      await user.click(await screen.findByRole('option', { name: /Assumption 1/i }))

      // Click confirm
      await user.click(screen.getByTestId('confirm-button'))

      // Wait for error message
      await waitFor(() => {
        expect(
          screen.getByText(/Error creating test card: Failed to create test card/i)
        ).toBeInTheDocument()
      })
      expect(mockOnClose).not.toHaveBeenCalled() // onClose should not be called on error
    })
  })
})
