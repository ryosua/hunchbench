import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import TimeSeriesWidget from './TimeSeriesWidget'
import TopListWidget from './TopListWidget'
import type { WidgetData } from '../../../graphql/analyticsTypes'
import { statWidgetData } from '../../Analytics/testFixtures'

const topQueries: WidgetData = {
  ...statWidgetData,
  columns: [
    { metric: 'impressions', label: 'Impressions', format: 'count' },
    { metric: 'ctr', label: 'CTR', format: 'percent' },
    { metric: 'position', label: 'Average position', format: 'decimal' },
  ],
  series: [],
  rows: [
    { key: 'meal kits', values: [1234, 0.045, 6.2] },
    { key: '', values: [10, 0, 2] },
  ],
}

describe('TopListWidget', () => {
  it('shows a row per key with formatted values', () => {
    render(<TopListWidget data={topQueries} dimensionLabel="Query" />)

    const table = screen.getByRole('table', { name: 'Top Query' })
    const [, first, second] = within(table).getAllByRole('row')
    expect(
      within(first)
        .getAllByRole('cell')
        .map((cell) => cell.textContent)
    ).toEqual(['meal kits', '1,234', '4.5%', '6.2'])
    expect(within(second).getByText('(not set)')).toBeInTheDocument()
  })

  it('says when there are no rows', () => {
    render(<TopListWidget data={{ ...topQueries, rows: [] }} dimensionLabel="Query" />)

    expect(screen.getByText('No rows in this period.')).toBeInTheDocument()
  })
})

describe('TimeSeriesWidget', () => {
  it('lists the unusual days when anomalies are flagged', () => {
    render(
      <TimeSeriesWidget
        flagAnomalies
        data={{
          ...statWidgetData,
          series: [
            {
              ...statWidgetData.series[0],
              daily: [
                { date: '2026-11-09', value: 900, mean: 300, anomaly: true },
                { date: '2026-11-10', value: 310, mean: 300, anomaly: false },
              ],
            },
          ],
        }}
      />
    )

    const unusual = screen.getByRole('figure', { name: 'Unusual days' })
    expect(within(unusual).getByText('1')).toBeInTheDocument()
    expect(within(unusual).getByText('Nov 9')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Active users by day' })).toBeInTheDocument()
  })
})
