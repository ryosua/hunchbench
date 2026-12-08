import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { ApolloClient, InMemoryCache } from '@apollo/client'
import { ApolloProvider } from '@apollo/client/react'
import { MockLink } from '@apollo/client/testing'
import { GET_TEST_CARDS_DATA } from 'graphql/queries'
import { getTestCardsVariables } from 'graphql/mutations'
import type { GetTestCardsDataQueryResult } from 'graphql/types'
import TestCards from './TestCards'

const testCardsData: GetTestCardsDataQueryResult = {
  testCards: [
    {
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
    },
  ],
}

const testCardsMock = {
  request: { query: GET_TEST_CARDS_DATA, variables: getTestCardsVariables(null, 'canvas-1') },
  result: { data: testCardsData },
  delay: 20,
}

const renderBoard = () => {
  const client = new ApolloClient({
    cache: new InMemoryCache(),
    link: new MockLink([testCardsMock, testCardsMock]),
  })
  render(
    <ApolloProvider client={client}>
      <MemoryRouter>
        <TestCards ideaId="idea-1" canvasId="canvas-1" />
      </MemoryRouter>
    </ApolloProvider>
  )
  return client
}

const filteredTestCardsMock = {
  request: {
    query: GET_TEST_CARDS_DATA,
    variables: getTestCardsVariables('assumption-1', 'canvas-1'),
  },
  result: {
    data: {
      ...testCardsData,
      assumption: { __typename: 'Assumption', id: 'assumption-1', description: 'Users will pay' },
    },
  },
}

const LocationDisplay = () => {
  const location = useLocation()
  return <div data-testid="location-search">{location.search}</div>
}

const renderFilteredBoard = () => {
  const client = new ApolloClient({
    cache: new InMemoryCache(),
    link: new MockLink([filteredTestCardsMock, testCardsMock]),
  })
  render(
    <ApolloProvider client={client}>
      <MemoryRouter initialEntries={['/ideas/idea-1/test-cards?assumption=assumption-1&card=tc-1']}>
        <TestCards ideaId="idea-1" canvasId="canvas-1" />
        <LocationDisplay />
      </MemoryRouter>
    </ApolloProvider>
  )
}

describe('TestCards', () => {
  it('filters by the assumption in the url and keeps the card expanded', async () => {
    renderFilteredBoard()

    expect(await screen.findByText('Filtered by Assumption: "Users will pay"')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Collapse test card' })).toBeInTheDocument()
  })

  it('removes the assumption from the url when the filter is cleared', async () => {
    const user = userEvent.setup()
    renderFilteredBoard()

    await user.click(await screen.findByLabelText('Clear assumption filter'))

    expect(screen.getByTestId('location-search')).toHaveTextContent('?card=tc-1')
    expect(await screen.findByRole('button', { name: 'New Test Card' })).toBeInTheDocument()
    expect(screen.queryByText(/Filtered by Assumption/)).not.toBeInTheDocument()
  })

  it('keeps the board mounted and cards expanded while refetching', async () => {
    const user = userEvent.setup()
    const client = renderBoard()

    await user.click(await screen.findByRole('button', { name: 'Expand test card' }))
    expect(screen.getByRole('button', { name: 'Collapse test card' })).toBeInTheDocument()

    await act(() => client.refetchQueries({ include: [GET_TEST_CARDS_DATA] }))

    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Collapse test card' })).toBeInTheDocument()
  })
})
