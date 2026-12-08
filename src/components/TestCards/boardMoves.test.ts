import { describe, expect, it } from 'vitest'
import { applyMove, dropStatus, planMove, reorderInput } from './boardMoves'

const cards = [
  { id: 'defined-1', status: 'defined' },
  { id: 'defined-2', status: 'defined' },
  { id: 'testing-1', status: 'testing' },
]

describe('dropStatus', () => {
  it('uses the status of the card being hovered', () => {
    expect(dropStatus(cards, 'testing-1')).toBe('testing')
  })

  it('uses the column when hovering its empty space', () => {
    expect(dropStatus(cards, 'inconclusive')).toBe('inconclusive')
  })

  it('returns null when nothing valid is hovered', () => {
    expect(dropStatus(cards, undefined)).toBeNull()
    expect(dropStatus(cards, 'unknown')).toBeNull()
  })
})

describe('planMove', () => {
  it('moves a card into an empty column', () => {
    expect(planMove(cards, 'testing-1', 'inconclusive')).toEqual({
      cardId: 'testing-1',
      status: 'inconclusive',
      orderedIds: ['testing-1'],
    })
  })

  it('inserts a card before the card it is dropped on in another column', () => {
    expect(planMove(cards, 'testing-1', 'defined-2')).toEqual({
      cardId: 'testing-1',
      status: 'defined',
      orderedIds: ['defined-1', 'testing-1', 'defined-2'],
    })
  })

  it('appends a card dropped on the empty space of another column', () => {
    expect(planMove(cards, 'testing-1', 'defined')).toEqual({
      cardId: 'testing-1',
      status: 'defined',
      orderedIds: ['defined-1', 'defined-2', 'testing-1'],
    })
  })

  it('reorders within a column', () => {
    expect(planMove(cards, 'defined-2', 'defined-1')).toEqual({
      cardId: 'defined-2',
      status: 'defined',
      orderedIds: ['defined-2', 'defined-1'],
    })
  })

  it('moves a card to the end when dropped on the empty space of its own column', () => {
    expect(planMove(cards, 'defined-1', 'defined')).toEqual({
      cardId: 'defined-1',
      status: 'defined',
      orderedIds: ['defined-2', 'defined-1'],
    })
  })

  it('does nothing when the order would not change', () => {
    expect(planMove(cards, 'defined-1', 'defined-1')).toBeNull()
    expect(planMove(cards, 'defined-2', 'defined')).toBeNull()
    expect(planMove(cards, 'testing-1', 'testing')).toBeNull()
  })

  it('does nothing when the drop target or card is unknown', () => {
    expect(planMove(cards, 'testing-1', undefined)).toBeNull()
    expect(planMove(cards, 'missing', 'defined')).toBeNull()
  })
})

describe('applyMove', () => {
  it('returns the cards untouched without a move', () => {
    expect(applyMove(cards, null)).toBe(cards)
  })

  it('places the moved card in its new column and order', () => {
    const moved = applyMove(cards, {
      cardId: 'testing-1',
      status: 'defined',
      orderedIds: ['defined-1', 'testing-1', 'defined-2'],
    })

    expect(moved.filter((card) => card.status === 'defined').map((card) => card.id)).toEqual([
      'defined-1',
      'testing-1',
      'defined-2',
    ])
    expect(moved.filter((card) => card.status === 'testing')).toEqual([])
  })
})

describe('reorderInput', () => {
  const move = { cardId: 'testing-1', status: 'inconclusive', orderedIds: ['testing-1'] }

  it('scopes the reorder to the assumption the board is filtered by', () => {
    expect(reorderInput('canvas-1', move, 'assumption-1')).toEqual({
      canvasId: 'canvas-1',
      status: 'inconclusive',
      testCardIds: ['testing-1'],
      assumptionId: 'assumption-1',
    })
  })

  it('reorders the whole column when the board is not filtered', () => {
    expect(reorderInput('canvas-1', move)).toEqual({
      canvasId: 'canvas-1',
      status: 'inconclusive',
      testCardIds: ['testing-1'],
      assumptionId: null,
    })
  })
})
