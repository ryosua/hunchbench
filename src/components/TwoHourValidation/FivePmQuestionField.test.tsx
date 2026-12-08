import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import FivePmQuestionField from './FivePmQuestionField'
import type { FivePmQuestion } from '../../graphql/fivePm'

const base = { options: null, showWhen: null, canvasSection: null }

const typeQuestion: FivePmQuestion = {
  ...base,
  id: 'pricingModel.type',
  prompt: 'What will your pricing model be?',
  hint: 'Pick one.',
  kind: 'select',
  options: [
    { value: 'subscription', label: 'Subscription' },
    { value: 'oneTime', label: 'One-time payment' },
    { value: 'other', label: 'Other' },
  ],
  canvasSection: 'Revenue Streams',
}

const priceQuestion: FivePmQuestion = {
  ...base,
  id: 'pricingModel.price',
  prompt: 'What will you charge?',
  hint: 'In US dollars.',
  kind: 'dollars',
}

const arpaQuestion: FivePmQuestion = {
  ...base,
  id: 'pricingModel.arpa',
  prompt: 'What will be your average revenue per account (ARPA)?',
  hint: 'Per customer, per month.',
  kind: 'arpa',
  canvasSection: 'Key Metrics',
}

const renderField = (question: FivePmQuestion, answers: Record<string, string>) => {
  const onChange = vi.fn()
  render(<FivePmQuestionField question={question} answers={answers} onChange={onChange} />)
  return onChange
}

describe('FivePmQuestionField', () => {
  it('lets the user pick a pricing model', async () => {
    const user = userEvent.setup()
    const onChange = renderField(typeQuestion, {})

    expect(
      screen.getByText('Pick one. Adds to the canvas under Revenue Streams.')
    ).toBeInTheDocument()
    await user.click(screen.getByRole('combobox', { name: 'What will your pricing model be?' }))
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Subscription',
      'One-time payment',
      'Other',
    ])
    await user.click(screen.getByRole('option', { name: 'One-time payment' }))

    expect(onChange).toHaveBeenCalledWith('oneTime')
  })

  it('takes a dollar amount', async () => {
    const user = userEvent.setup()
    const onChange = renderField(priceQuestion, {})

    await user.type(screen.getByRole('textbox', { name: 'What will you charge?' }), '9')

    expect(onChange).toHaveBeenCalledWith('9')
    expect(screen.getByText('$')).toBeInTheDocument()
  })

  it('flags an amount that is not a dollar amount', () => {
    renderField(priceQuestion, { 'pricingModel.price': 'about ten' })

    expect(screen.getByText('Enter a dollar amount, like 49 or 8.33.')).toBeInTheDocument()
  })

  it('calculates the monthly ARPA from a yearly subscription', () => {
    renderField(arpaQuestion, {
      'pricingModel.type': 'subscription',
      'pricingModel.price': '100',
      'pricingModel.billingPeriod': 'annual',
    })

    const field = screen.getByRole('textbox', { name: arpaQuestion.prompt })
    expect(field).toHaveValue('$8.33 per month')
    expect(field).toHaveAttribute('readonly')
    expect(
      screen.getByText(
        'Calculated: Your yearly price spread over 12 months. Per customer, per month. Adds to the canvas under Key Metrics.'
      )
    ).toBeInTheDocument()
  })

  it('spreads a one-time payment over 12 months', () => {
    renderField(arpaQuestion, { 'pricingModel.type': 'oneTime', 'pricingModel.price': '120' })

    expect(screen.getByRole('textbox', { name: arpaQuestion.prompt })).toHaveValue('$10 per month')
  })

  it('lets the user enter the monthly ARPA for other pricing', async () => {
    const user = userEvent.setup()
    const onChange = renderField(arpaQuestion, { 'pricingModel.type': 'other' })

    const field = screen.getByRole('textbox', { name: arpaQuestion.prompt })
    expect(field).not.toHaveAttribute('readonly')
    expect(screen.getByText('per month')).toBeInTheDocument()
    await user.type(field, '5')

    expect(onChange).toHaveBeenCalledWith('5')
  })
})
