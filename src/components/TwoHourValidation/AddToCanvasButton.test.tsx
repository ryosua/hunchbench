import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MockedProvider } from '@apollo/client/testing/react'
import type { MockedResponse } from '@apollo/client/testing'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import AddToCanvasButton from './AddToCanvasButton'
import { ADD_FIVE_PM_ANSWERS_TO_CANVAS } from '../../graphql/fivePm'
import { GET_CANVAS_DATA } from '../../graphql/queries'

const addMock = (addedCount: number, skippedCount: number): MockedResponse => ({
  request: { query: ADD_FIVE_PM_ANSWERS_TO_CANVAS, variables: { ideaId: 'idea-1' } },
  result: {
    data: {
      addFivePmAnswersToCanvas: {
        __typename: 'FivePmCanvasResult',
        addedCount,
        skippedCount,
      },
    },
  },
})

const canvasMock: MockedResponse = {
  request: { query: GET_CANVAS_DATA, variables: { id: 'canvas-1' } },
  result: { data: { canvas: { __typename: 'Canvas', id: 'canvas-1', sections: [] } } },
}

const renderButton = (mocks: MockedResponse[], disabled = false) =>
  render(
    <MockedProvider mocks={mocks}>
      <MemoryRouter>
        <AddToCanvasButton ideaId="idea-1" canvasId="canvas-1" disabled={disabled} />
      </MemoryRouter>
    </MockedProvider>
  )

describe('AddToCanvasButton', () => {
  it('is disabled when told to be', () => {
    renderButton([], true)

    expect(screen.getByRole('button', { name: 'Add to Canvas' })).toBeDisabled()
  })

  it('reports how many assumptions were added and links to the canvas', async () => {
    const user = userEvent.setup()
    renderButton([addMock(3, 1), canvasMock])

    await user.click(screen.getByRole('button', { name: 'Add to Canvas' }))

    expect(
      await screen.findByText('Added 3 assumptions to the canvas. Skipped 1 already on the canvas.')
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'View Canvas' })).toHaveAttribute(
      'href',
      '/ideas/idea-1'
    )
  })

  it('says when there is nothing new to add', async () => {
    const user = userEvent.setup()
    renderButton([addMock(0, 2), canvasMock])

    await user.click(screen.getByRole('button', { name: 'Add to Canvas' }))

    expect(
      await screen.findByText('Nothing new to add. Skipped 2 already on the canvas.')
    ).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'View Canvas' })).not.toBeInTheDocument()
  })

  it('shows an error when adding fails', async () => {
    const user = userEvent.setup()
    renderButton([
      {
        request: { query: ADD_FIVE_PM_ANSWERS_TO_CANVAS, variables: { ideaId: 'idea-1' } },
        error: new Error('No canvas'),
      },
    ])

    await user.click(screen.getByRole('button', { name: 'Add to Canvas' }))

    expect(
      await screen.findByText("Couldn't add to the canvas. Something went wrong. Please try again.")
    ).toBeInTheDocument()
  })
})
