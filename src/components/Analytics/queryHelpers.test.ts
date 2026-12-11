import { describe, expect, it } from 'vitest'
import type { QueryFilter } from '../../graphql/analyticsTypes'
import { cleanFilters, toQueryFilterInput } from './queryHelpers'

const cachedFilter = {
  __typename: 'QueryFilter',
  field: 'eventName',
  operator: 'equals',
  values: ['sign_up'],
} as QueryFilter

describe('toQueryFilterInput', () => {
  it('drops __typename and keeps the other fields', () => {
    expect(toQueryFilterInput(cachedFilter)).toEqual({
      field: 'eventName',
      operator: 'equals',
      values: ['sign_up'],
    })
  })
})

describe('cleanFilters', () => {
  it('builds filter inputs without __typename', () => {
    expect(cleanFilters([cachedFilter])[0]).not.toHaveProperty('__typename')
  })

  it('trims fields and values and drops empty filters', () => {
    expect(
      cleanFilters([
        { field: ' eventName ', operator: 'inList', values: [' a ', '', 'b'] },
        { field: '', operator: 'equals', values: ['x'] },
        { field: 'pagePath', operator: 'equals', values: [' '] },
      ])
    ).toEqual([{ field: 'eventName', operator: 'inList', values: ['a', 'b'] }])
  })
})
