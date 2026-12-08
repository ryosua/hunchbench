import { describe, expect, it } from 'vitest'
import { reorderTestCardIds } from './reorderTestCardIds'

describe('reorderTestCardIds', () => {
  it('moves a card before the card it is dropped over', () => {
    expect(reorderTestCardIds(['first', 'second', 'third'], 'third', 'first')).toEqual([
      'third',
      'first',
      'second',
    ])
  })

  it('keeps the current order when a card is dropped onto itself', () => {
    expect(reorderTestCardIds(['first', 'second'], 'second', 'second')).toEqual(['first', 'second'])
  })
})
