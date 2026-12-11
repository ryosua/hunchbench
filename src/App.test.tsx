import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MockedProvider } from '@apollo/client/testing/react'
import type { MockedResponse } from '@apollo/client/testing'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import { GET_IDEAS } from './graphql/queries'
import { CREATE_IDEA, DELETE_IDEA, SET_DEFAULT_IDEA, UPDATE_IDEA } from './graphql/mutations'
import { GET_GOOGLE_SERVICE_ACCOUNT } from './graphql/settings'

vi.mock('./components/LeanCanvas', () => ({
  default: ({ selectedCanvasId }: { selectedCanvasId: string }) => (
    <div data-testid="lean-canvas">{selectedCanvasId}</div>
  ),
}))

vi.mock('./components/TestCards', () => ({
  default: ({ canvasId }: { canvasId: string }) => <div data-testid="test-cards">{canvasId}</div>,
}))

vi.mock('./components/Dashboard', () => ({
  default: ({ ideaId, canvasId }: { ideaId: string; canvasId: string }) => (
    <div data-testid="dashboard">{`${ideaId} ${canvasId}`}</div>
  ),
}))

vi.mock('./components/TwoHourValidation', () => ({
  default: ({ ideaId }: { ideaId: string }) => (
    <div data-testid="two-hour-validation">{ideaId}</div>
  ),
}))

const LocationDisplay = () => {
  const location = useLocation()
  return <div data-testid="location">{`${location.pathname}${location.search}`}</div>
}

const renderApp = (mocks: MockedResponse[], initialEntry = '/') =>
  render(
    <MockedProvider mocks={mocks}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <App />
        <LocationDisplay />
      </MemoryRouter>
    </MockedProvider>
  )

const twoIdeasMock: MockedResponse = {
  request: { query: GET_IDEAS },
  result: {
    data: {
      ideas: [
        {
          id: 'idea-1',
          name: 'Idea 1',
          description: null,
          isDefault: false,
          assumptionCount: 1,
          canvas: { id: 'canvas-1' },
        },
        {
          id: 'idea-2',
          name: 'Idea 2',
          description: null,
          isDefault: true,
          assumptionCount: 1,
          canvas: { id: 'canvas-2' },
        },
      ],
    },
  },
}

const emptyIdea = (id: string, name: string) => ({
  id,
  name,
  description: null,
  isDefault: false,
  assumptionCount: 0,
  canvas: { id: `canvas-${id}` },
})

const ideasMock = (ideas: ReturnType<typeof emptyIdea>[]): MockedResponse => ({
  request: { query: GET_IDEAS },
  result: { data: { ideas } },
})

const ideaWithoutAssumptionsMock: MockedResponse = {
  request: { query: GET_IDEAS },
  result: {
    data: {
      ideas: [
        {
          id: 'idea-empty',
          name: 'Empty Idea',
          description: null,
          isDefault: true,
          assumptionCount: 0,
          canvas: { id: 'canvas-empty' },
        },
      ],
    },
  },
}

describe('App', () => {
  it('redirects the root path to the default idea', async () => {
    renderApp([twoIdeasMock])

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/ideas/idea-2'))
    expect(screen.getByTestId('lean-canvas')).toHaveTextContent('canvas-2')
  })

  it('opens the default idea on two-hour validation when it has no assumptions', async () => {
    renderApp([ideaWithoutAssumptionsMock])

    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent('/ideas/idea-empty/validation')
    )
    expect(screen.getByTestId('two-hour-validation')).toHaveTextContent('idea-empty')
  })

  it('opens an unknown idea link on two-hour validation when the default idea has no assumptions', async () => {
    renderApp([ideaWithoutAssumptionsMock], '/ideas/missing')

    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent('/ideas/idea-empty/validation')
    )
  })

  it('keeps an explicit canvas link on the canvas even without assumptions', async () => {
    renderApp([ideaWithoutAssumptionsMock], '/ideas/idea-empty')

    expect(await screen.findByTestId('lean-canvas')).toHaveTextContent('canvas-empty')
    expect(screen.getByTestId('location')).toHaveTextContent('/ideas/idea-empty')
  })

  it('redirects an old canvas link to the idea with the same id', async () => {
    renderApp([twoIdeasMock], '/canvases/idea-1/test-cards?assumption=assumption-1')

    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent(
        '/ideas/idea-1/test-cards?assumption=assumption-1'
      )
    )
    expect(await screen.findByTestId('test-cards')).toHaveTextContent('canvas-1')
  })

  it('shows the New Idea button', async () => {
    renderApp([twoIdeasMock], '/ideas/idea-1')

    await screen.findByTestId('lean-canvas')
    expect(screen.getByRole('button', { name: 'New Idea' })).toBeEnabled()
    expect(screen.queryByRole('button', { name: 'New Canvas' })).not.toBeInTheDocument()
  })

  it('opens the idea from the url', async () => {
    renderApp([twoIdeasMock], '/ideas/idea-1')

    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Active Idea' })).toHaveTextContent('Idea 1')
    )
    expect(screen.getByTestId('location')).toHaveTextContent('/ideas/idea-1')
  })

  it('opens the test cards tab from the url', async () => {
    renderApp([twoIdeasMock], '/ideas/idea-1/test-cards?assumption=assumption-1')

    expect(await screen.findByTestId('test-cards')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Test Cards' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('combobox', { name: 'Active Idea' })).toHaveTextContent('Idea 1')
  })

  it('redirects an unknown idea to the default idea on the same tab', async () => {
    renderApp([twoIdeasMock], '/ideas/missing/test-cards')

    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent('/ideas/idea-2/test-cards')
    )
    expect(screen.getByTestId('test-cards')).toBeInTheDocument()
  })

  it('updates the url when another idea is selected', async () => {
    const user = userEvent.setup()
    renderApp([twoIdeasMock], '/ideas/idea-2/test-cards?assumption=assumption-1')

    await screen.findByTestId('test-cards')
    await user.click(screen.getByRole('combobox', { name: 'Active Idea' }))
    await user.click(await screen.findByRole('option', { name: 'Idea 1' }))

    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent('/ideas/idea-1/test-cards')
    )
    expect(screen.getByTestId('location')).not.toHaveTextContent('assumption')
  })

  it('navigates between tabs', async () => {
    const user = userEvent.setup()
    renderApp([twoIdeasMock], '/ideas/idea-1')

    await screen.findByTestId('lean-canvas')
    await user.click(screen.getByRole('tab', { name: 'Test Cards' }))

    expect(screen.getByTestId('location')).toHaveTextContent('/ideas/idea-1/test-cards')
    expect(screen.getByTestId('test-cards')).toBeInTheDocument()
  })

  it('opens the dashboard tab and keeps it when switching ideaes', async () => {
    const user = userEvent.setup()
    renderApp([twoIdeasMock], '/ideas/idea-1')

    await screen.findByTestId('lean-canvas')
    await user.click(screen.getByRole('tab', { name: 'Dashboard' }))

    expect(screen.getByTestId('location')).toHaveTextContent('/ideas/idea-1/dashboard')
    expect(screen.getByTestId('dashboard')).toHaveTextContent('idea-1 canvas-1')
    expect(screen.getByRole('tab', { name: 'Dashboard' })).toHaveAttribute('aria-selected', 'true')
  })

  it('opens the two-hour validation tab from the tab bar', async () => {
    const user = userEvent.setup()
    renderApp([twoIdeasMock], '/ideas/idea-1')

    await screen.findByTestId('lean-canvas')
    expect(screen.getAllByRole('tab')[0]).toHaveAccessibleName('2-Hour Validation')
    await user.click(screen.getByRole('tab', { name: '2-Hour Validation' }))

    expect(screen.getByTestId('location')).toHaveTextContent('/ideas/idea-1/validation')
    expect(screen.getByTestId('two-hour-validation')).toHaveTextContent('idea-1')
    expect(screen.getByRole('tab', { name: '2-Hour Validation' })).toHaveAttribute(
      'aria-selected',
      'true'
    )
  })

  it('switches to the canvas of an idea with assumptions and back to two-hour validation of one without', async () => {
    const user = userEvent.setup()
    const ideas = [
      { ...emptyIdea('idea-1', 'Idea 1'), isDefault: true },
      { ...emptyIdea('idea-2', 'Idea 2'), assumptionCount: 2 },
    ]
    const mocks = [ideasMock(ideas), ideasMock(ideas), ideasMock(ideas)]
    renderApp(mocks, '/ideas/idea-1/validation')

    await screen.findByTestId('two-hour-validation')
    await user.click(screen.getByRole('combobox', { name: 'Active Idea' }))
    await user.click(await screen.findByRole('option', { name: 'Idea 2' }))

    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent(/^\/ideas\/idea-2$/)
    )
    expect(await screen.findByTestId('lean-canvas')).toHaveTextContent('canvas-idea-2')

    await user.click(screen.getByRole('combobox', { name: 'Active Idea' }))
    await user.click(await screen.findByRole('option', { name: 'Idea 1' }))

    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent('/ideas/idea-1/validation')
    )
  })

  it('uses the latest assumption count when switching ideas', async () => {
    const user = userEvent.setup()
    const before = [
      { ...emptyIdea('idea-1', 'Idea 1'), isDefault: true, assumptionCount: 1 },
      emptyIdea('idea-2', 'Idea 2'),
    ]
    const after = [before[0], { ...before[1], assumptionCount: 3 }]
    renderApp([ideasMock(before), ideasMock(after)], '/ideas/idea-1')

    await screen.findByTestId('lean-canvas')
    await user.click(screen.getByRole('combobox', { name: 'Active Idea' }))
    await user.click(await screen.findByRole('option', { name: 'Idea 2' }))

    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent(/^\/ideas\/idea-2$/)
    )
  })

  it('redirects an unknown idea to the default idea on the dashboard tab', async () => {
    renderApp([twoIdeasMock], '/ideas/missing/dashboard')

    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent('/ideas/idea-2/dashboard')
    )
  })

  it('disables delete when only one idea exists', async () => {
    const mocks: MockedResponse[] = [
      {
        request: { query: GET_IDEAS },
        result: {
          data: {
            ideas: [
              {
                id: 'idea-1',
                name: 'Idea 1',
                description: null,
                isDefault: false,
                assumptionCount: 1,
                canvas: { id: 'canvas-1' },
              },
            ],
          },
        },
      },
    ]

    renderApp(mocks)

    await waitFor(() => expect(screen.getByText('Idea 1')).toBeInTheDocument())
    expect(screen.getByRole('button', { name: 'Delete Idea' })).toBeDisabled()
  })

  it('deletes the active idea and selects the next one', async () => {
    const user = userEvent.setup()
    const mocks: MockedResponse[] = [
      {
        request: { query: GET_IDEAS },
        result: {
          data: {
            ideas: [
              {
                id: 'idea-1',
                name: 'Idea 1',
                description: null,
                isDefault: false,
                assumptionCount: 1,
                canvas: { id: 'canvas-1' },
              },
              {
                id: 'idea-2',
                name: 'Idea 2',
                description: 'Next idea',
                isDefault: false,
                assumptionCount: 1,
                canvas: { id: 'canvas-2' },
              },
            ],
          },
        },
      },
      {
        request: { query: DELETE_IDEA, variables: { id: 'idea-1' } },
        result: { data: { deleteIdea: { id: 'idea-1' } } },
      },
      {
        request: { query: GET_IDEAS },
        result: {
          data: {
            ideas: [
              {
                id: 'idea-2',
                name: 'Idea 2',
                description: 'Next idea',
                isDefault: false,
                assumptionCount: 1,
                canvas: { id: 'canvas-2' },
              },
            ],
          },
        },
      },
    ]

    renderApp(mocks)

    await waitFor(() => expect(screen.getByText('Idea 1')).toBeInTheDocument())

    await user.click(screen.getByRole('button', { name: 'Delete Idea' }))
    expect(await screen.findByRole('heading', { name: 'Delete Idea' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Delete' }))

    await waitFor(() => expect(screen.getByText('Idea 2')).toBeInTheDocument())
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: 'Delete Idea' })).not.toBeInTheDocument()
    )
  })

  it('edits the active idea name', async () => {
    const user = userEvent.setup()
    const mocks: MockedResponse[] = [
      {
        request: { query: GET_IDEAS },
        result: {
          data: {
            ideas: [
              {
                id: 'idea-1',
                name: 'Idea 1',
                description: 'Description',
                isDefault: false,
                assumptionCount: 1,
                canvas: { id: 'canvas-1' },
              },
            ],
          },
        },
      },
      {
        request: {
          query: UPDATE_IDEA,
          variables: {
            id: 'idea-1',
            input: { name: 'Updated Idea', description: 'Description' },
          },
        },
        result: {
          data: {
            updateIdea: { id: 'idea-1', name: 'Updated Idea', description: 'Description' },
          },
        },
      },
      {
        request: { query: GET_IDEAS },
        result: {
          data: {
            ideas: [
              {
                id: 'idea-1',
                name: 'Updated Idea',
                description: 'Description',
                isDefault: false,
                assumptionCount: 1,
                canvas: { id: 'canvas-1' },
              },
            ],
          },
        },
      },
    ]

    renderApp(mocks)

    await waitFor(() => expect(screen.getByText('Idea 1')).toBeInTheDocument())

    const editButton = screen.getByRole('button', { name: 'Edit Idea' })
    await waitFor(() => expect(editButton).toBeEnabled())
    await user.click(editButton)
    expect(await screen.findByRole('heading', { name: 'Edit Idea' })).toBeInTheDocument()

    const nameField = await screen.findByLabelText(/Idea Name/i)
    await user.clear(nameField)
    await user.type(nameField, 'Updated Idea')
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))

    await waitFor(() => expect(screen.getByText('Updated Idea')).toBeInTheDocument())
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: 'Edit Idea' })).not.toBeInTheDocument()
    )
  })

  it('auto-selects the default idea on load', async () => {
    const mocks: MockedResponse[] = [
      {
        request: { query: GET_IDEAS },
        result: {
          data: {
            ideas: [
              {
                id: 'idea-1',
                name: 'Idea 1',
                description: null,
                isDefault: false,
                assumptionCount: 1,
                canvas: { id: 'canvas-1' },
              },
              {
                id: 'idea-2',
                name: 'Idea 2',
                description: null,
                isDefault: true,
                assumptionCount: 1,
                canvas: { id: 'canvas-2' },
              },
            ],
          },
        },
      },
    ]

    renderApp(mocks)

    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Active Idea' })).toHaveTextContent('Idea 2')
    )
    expect(screen.getByRole('button', { name: 'Default Idea' })).toBeDisabled()
  })

  it('sets the active idea as the default', async () => {
    const user = userEvent.setup()
    const mocks: MockedResponse[] = [
      {
        request: { query: GET_IDEAS },
        result: {
          data: {
            ideas: [
              {
                id: 'idea-1',
                name: 'Idea 1',
                description: null,
                isDefault: false,
                assumptionCount: 1,
                canvas: { id: 'canvas-1' },
              },
            ],
          },
        },
      },
      {
        request: { query: SET_DEFAULT_IDEA, variables: { id: 'idea-1' } },
        result: { data: { setDefaultIdea: { id: 'idea-1', isDefault: true } } },
      },
      {
        request: { query: GET_IDEAS },
        result: {
          data: {
            ideas: [
              {
                id: 'idea-1',
                name: 'Idea 1',
                description: null,
                isDefault: true,
                assumptionCount: 1,
                canvas: { id: 'canvas-1' },
              },
            ],
          },
        },
      },
    ]

    renderApp(mocks)

    const setDefaultButton = await screen.findByRole('button', { name: 'Set as Default Idea' })
    await waitFor(() => expect(setDefaultButton).toBeEnabled())
    await user.click(setDefaultButton)

    expect(await screen.findByRole('button', { name: 'Default Idea' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Set as Default Idea' })).not.toBeInTheDocument()
  })

  it('creates an idea from the top bar and opens its 2-Hour Validation tab', async () => {
    const user = userEvent.setup()
    const input = { name: 'Coffee Cart', description: 'A fresh model' }
    const mocks: MockedResponse[] = [
      {
        request: { query: GET_IDEAS },
        result: {
          data: {
            ideas: [
              {
                id: 'idea-1',
                name: 'Idea 1',
                description: null,
                isDefault: true,
                assumptionCount: 1,
                canvas: { id: 'canvas-1' },
              },
            ],
          },
        },
      },
      {
        request: { query: CREATE_IDEA, variables: { input } },
        result: {
          data: { createIdea: { id: 'idea-new', ...input, canvas: { id: 'canvas-new' } } },
        },
      },
      {
        request: { query: GET_IDEAS },
        result: {
          data: {
            ideas: [
              {
                id: 'idea-1',
                name: 'Idea 1',
                description: null,
                isDefault: true,
                assumptionCount: 1,
                canvas: { id: 'canvas-1' },
              },
              {
                id: 'idea-new',
                isDefault: false,
                assumptionCount: 0,
                ...input,
                canvas: { id: 'canvas-new' },
              },
            ],
          },
        },
      },
    ]

    renderApp(mocks, '/ideas/idea-1/test-cards')

    await screen.findByTestId('test-cards')
    await user.click(screen.getByRole('button', { name: 'New Idea' }))
    await user.type(await screen.findByLabelText(/Idea Name/i), input.name)
    await user.type(screen.getByLabelText(/Description/i), input.description)
    await user.click(screen.getByRole('button', { name: 'Create Idea' }))

    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent('/ideas/idea-new/validation')
    )
    expect(await screen.findByRole('combobox', { name: 'Active Idea' })).toHaveTextContent(
      'Coffee Cart'
    )
    expect(screen.getByText('A fresh model')).toBeInTheDocument()
    expect(screen.getByTestId('two-hour-validation')).toHaveTextContent('idea-new')
    expect(screen.getByRole('tab', { name: '2-Hour Validation' })).toHaveAttribute(
      'aria-selected',
      'true'
    )
  })

  it('shows an error when creating an idea fails', async () => {
    const user = userEvent.setup()
    const mocks: MockedResponse[] = [
      twoIdeasMock,
      {
        request: { query: CREATE_IDEA, variables: { input: { name: 'Broken' } } },
        error: new Error('Name already taken'),
      },
    ]

    renderApp(mocks, '/ideas/idea-1')

    await screen.findByTestId('lean-canvas')
    await user.click(screen.getByRole('button', { name: 'New Idea' }))
    await user.type(await screen.findByLabelText(/Idea Name/i), 'Broken')
    await user.click(screen.getByRole('button', { name: 'Create Idea' }))

    expect(await screen.findByText(/Couldn't create the idea/)).toBeInTheDocument()
    expect(screen.queryByText(/Name already taken/)).not.toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/ideas/idea-1')
  })

  it('opens the Use with Claude instructions from the top bar', async () => {
    const user = userEvent.setup()
    renderApp([twoIdeasMock], '/ideas/idea-1')

    await screen.findByTestId('lean-canvas')
    await user.click(screen.getByRole('button', { name: 'Use with Claude' }))

    expect(
      await screen.findByRole('heading', { name: 'Use with Claude (MCP)' })
    ).toBeInTheDocument()
  })

  it('opens Settings from the top bar', async () => {
    const user = userEvent.setup()
    renderApp(
      [
        twoIdeasMock,
        {
          request: { query: GET_GOOGLE_SERVICE_ACCOUNT },
          result: { data: { googleServiceAccount: { source: 'NONE', clientEmail: null } } },
        },
      ],
      '/ideas/idea-1'
    )

    await screen.findByTestId('lean-canvas')
    await user.click(screen.getByRole('link', { name: 'Settings' }))

    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/settings')
  })

  it('toggles between light and dark mode', async () => {
    const user = userEvent.setup()
    renderApp([twoIdeasMock], '/ideas/idea-1')

    await user.click(await screen.findByRole('button', { name: 'Switch to dark mode' }))
    expect(await screen.findByRole('button', { name: 'Switch to light mode' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Switch to light mode' }))
    expect(await screen.findByRole('button', { name: 'Switch to dark mode' })).toBeInTheDocument()
  })
})
