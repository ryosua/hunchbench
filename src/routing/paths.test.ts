import { describe, expect, it } from 'vitest'
import { dashboardPath, ideaPath, landingPath, testCardsPath, validationPath } from './paths'

describe('paths', () => {
  it('builds the idea path', () => {
    expect(ideaPath('idea-1')).toBe('/ideas/idea-1')
  })

  it('encodes idea ids', () => {
    expect(ideaPath('a/b')).toBe('/ideas/a%2Fb')
  })

  it('builds the test cards path', () => {
    expect(testCardsPath('idea-1')).toBe('/ideas/idea-1/test-cards')
  })

  it('builds the test cards path filtered by assumption', () => {
    expect(testCardsPath('idea-1', 'assumption-1')).toBe(
      '/ideas/idea-1/test-cards?assumption=assumption-1'
    )
  })

  it('builds the dashboard path', () => {
    expect(dashboardPath('idea-1')).toBe('/ideas/idea-1/dashboard')
  })

  it('builds the two-hour validation path', () => {
    expect(validationPath('idea-1')).toBe('/ideas/idea-1/validation')
  })

  it('lands on the canvas when the idea has assumptions', () => {
    expect(landingPath({ id: 'idea-1', assumptionCount: 2 })).toBe('/ideas/idea-1')
  })

  it('lands on two-hour validation when the idea has no assumptions', () => {
    expect(landingPath({ id: 'idea-1', assumptionCount: 0 })).toBe('/ideas/idea-1/validation')
  })
})
