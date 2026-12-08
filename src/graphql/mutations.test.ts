import { InMemoryCache } from '@apollo/client'
import { describe, it, expect } from 'vitest'
import { GET_TEST_CARDS_DATA } from './queries'
import {
  evictStaleTestCardLists,
  getTestCardsVariables,
  getTestCardRefetchOptions,
} from './mutations'
import type { TestCard } from './types'

const testCard = (id: string, assumptionId: string | null): TestCard =>
  ({
    __typename: 'TestCard',
    id,
    description: `Card ${id}`,
    hypothesis: null,
    method: null,
    criteria: null,
    successCriteria: null,
    targetAudience: null,
    dueDate: null,
    cost: null,
    results: null,
    learning: null,
    status: 'defined',
    position: 0,
    assumptionId,
    notes: [],
  }) as unknown as TestCard

const writeList = (
  cache: InMemoryCache,
  assumptionId: string | null,
  cards: TestCard[],
  canvasId = 'default-canvas'
) => {
  const variables = getTestCardsVariables(assumptionId, canvasId)
  cache.writeQuery({
    query: GET_TEST_CARDS_DATA,
    variables,
    data: {
      testCards: cards,
      ...(assumptionId
        ? { assumption: { __typename: 'Assumption', id: assumptionId, description: 'Email' } }
        : {}),
    },
  })
}

const readList = (cache: InMemoryCache, assumptionId: string | null, canvasId = 'default-canvas') =>
  cache.readQuery<{ testCards: TestCard[] }>({
    query: GET_TEST_CARDS_DATA,
    variables: getTestCardsVariables(assumptionId, canvasId),
  })

describe('getTestCardsVariables', () => {
  it('normalises a missing assumption id to an unfiltered list', () => {
    expect(getTestCardsVariables(undefined)).toEqual({
      assumptionId: null,
      includeAssumption: false,
      canvasId: 'default-canvas',
    })
  })

  it('requests the assumption when filtering by one', () => {
    expect(getTestCardsVariables('assumption-1', 'canvas-2')).toEqual({
      assumptionId: 'assumption-1',
      includeAssumption: true,
      canvasId: 'canvas-2',
    })
  })
})

describe('evictStaleTestCardLists', () => {
  it('drops the unfiltered list when a card is added under a filter', () => {
    const cache = new InMemoryCache()
    writeList(cache, null, [testCard('1', 'assumption-1')])
    writeList(cache, 'assumption-1', [testCard('1', 'assumption-1')])

    evictStaleTestCardLists('default-canvas', 'assumption-1')(cache)

    expect(readList(cache, null)).toBeNull()
    expect(readList(cache, 'assumption-1')?.testCards).toHaveLength(1)
  })

  it('drops a filtered list when a card changes on the unfiltered board', () => {
    const cache = new InMemoryCache()
    writeList(cache, null, [testCard('1', 'assumption-1')])
    writeList(cache, 'assumption-1', [testCard('1', 'assumption-1')])

    evictStaleTestCardLists('default-canvas', null)(cache)

    expect(readList(cache, 'assumption-1')).toBeNull()
    expect(readList(cache, null)?.testCards).toHaveLength(1)
  })

  it('keeps every list it is told to keep', () => {
    const cache = new InMemoryCache()
    writeList(cache, null, [testCard('1', 'assumption-1')])
    writeList(cache, 'assumption-1', [testCard('1', 'assumption-1')])
    writeList(cache, 'assumption-2', [])

    evictStaleTestCardLists('default-canvas', 'assumption-1', 'assumption-2')(cache)

    expect(readList(cache, null)).toBeNull()
    expect(readList(cache, 'assumption-1')?.testCards).toHaveLength(1)
    expect(readList(cache, 'assumption-2')?.testCards).toHaveLength(0)
  })

  it('leaves lists for other canvases alone', () => {
    const cache = new InMemoryCache()
    writeList(cache, null, [testCard('1', null)], 'canvas-2')

    evictStaleTestCardLists('default-canvas', null)(cache)

    expect(readList(cache, null, 'canvas-2')?.testCards).toHaveLength(1)
  })
})

describe('getTestCardRefetchOptions', () => {
  it('refetches the canvas and the list currently on screen', () => {
    const { refetchQueries } = getTestCardRefetchOptions('assumption-1', 'canvas-2')

    expect(refetchQueries[1]).toEqual({
      query: GET_TEST_CARDS_DATA,
      variables: { assumptionId: 'assumption-1', includeAssumption: true, canvasId: 'canvas-2' },
    })
  })

  it('evicts the lists it does not refetch', () => {
    const cache = new InMemoryCache()
    writeList(cache, null, [])
    writeList(cache, 'assumption-1', [])

    getTestCardRefetchOptions('assumption-1').update(cache)

    expect(readList(cache, null)).toBeNull()
    expect(readList(cache, 'assumption-1')).not.toBeNull()
  })
})
