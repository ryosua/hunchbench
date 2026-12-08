import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import QueryFields from './QueryFields'
import { cleanFilters, type QueryValue } from './queryHelpers'
import { gaConnection, providers, senderConnection } from './testFixtures'

const Harness = ({ onChange }: { onChange: (value: QueryValue) => void }) => {
  const [value, setValue] = useState<QueryValue>({
    connectionId: 'conn-ga',
    metrics: [],
    dimension: '',
    filters: [],
  })
  return (
    <QueryFields
      connections={[gaConnection, senderConnection]}
      providers={providers}
      value={value}
      onChange={(next) => {
        setValue(next)
        onChange(next)
      }}
    />
  )
}

describe('QueryFields', () => {
  const user = userEvent.setup()

  it('stores the metric name when a metric is picked from the list', async () => {
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)

    await user.click(screen.getByLabelText('Metric'))
    await user.click(await screen.findByRole('option', { name: 'Event count' }))
    await user.click(screen.getByLabelText('Break down by (optional)'))

    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ metrics: ['eventCount'] }))
    expect(screen.getByLabelText('Metric')).toHaveValue('Event count')
  })

  it('keeps a metric name typed by hand', async () => {
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)

    await user.type(screen.getByLabelText('Metric'), 'keyEvents{Enter}')
    await user.tab()

    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ metrics: ['keyEvents'] }))
  })

  it('adds and removes filters', async () => {
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)

    await user.click(screen.getByRole('button', { name: 'Add filter' }))
    await user.type(screen.getByLabelText('Value'), 'waitlist_signup')
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        filters: [{ field: '', operator: 'equals', values: ['waitlist_signup'] }],
      })
    )

    await user.click(screen.getByRole('button', { name: 'Remove filter 1' }))
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ filters: [] }))
  })

  it('resets the query when the data source changes', async () => {
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)

    await user.click(screen.getByLabelText('Data source'))
    await user.click(await screen.findByRole('option', { name: /Sender.net · Email list/ }))

    expect(onChange).toHaveBeenLastCalledWith({
      connectionId: 'conn-sender',
      metrics: [],
      dimension: '',
      filters: [],
    })
  })
})

describe('cleanFilters', () => {
  it('drops empty filters and trims values', () => {
    expect(
      cleanFilters([
        { field: ' eventName ', operator: 'inList', values: [' a', 'b ', ''] },
        { field: '', operator: 'equals', values: ['x'] },
        { field: 'pagePath', operator: 'equals', values: [''] },
      ])
    ).toEqual([{ field: 'eventName', operator: 'inList', values: ['a', 'b'] }])
  })
})
