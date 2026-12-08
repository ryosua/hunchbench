import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import StatusLegend from './StatusLegend'

describe('StatusLegend', () => {
  it('lists every assumption status', () => {
    render(<StatusLegend />)

    const legend = screen.getByRole('list', { name: 'Assumption status legend' })
    expect(
      within(legend)
        .getAllByRole('listitem')
        .map((item) => item.textContent)
    ).toEqual(['No evidence', 'Supporting Evidence', 'Mixed evidence', 'Contradicting Evidence'])
  })
})
