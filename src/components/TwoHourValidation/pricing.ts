import type { FivePmQuestion } from '../../graphql/fivePm'

type Answers = Record<string, string>

export const PRICING_TYPE = 'pricingModel.type'
export const PRICE = 'pricingModel.price'
export const BILLING_PERIOD = 'pricingModel.billingPeriod'
export const ARPA = 'pricingModel.arpa'

export const parseDollars = (value: string) => {
  const amount = Number(value.replace(/[$,\s]/g, ''))
  return value.trim() && Number.isFinite(amount) && amount >= 0 ? amount : null
}

export const formatDollars = (amount: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount)

export const isArpaCalculated = (answers: Answers) =>
  answers[PRICING_TYPE] === 'subscription' || answers[PRICING_TYPE] === 'oneTime'

export const calculatedArpa = (answers: Answers) => {
  const price = parseDollars(answers[PRICE] ?? '')
  if (price === null) {
    return null
  }
  const isMonthly = answers[PRICING_TYPE] === 'subscription' && answers[BILLING_PERIOD] !== 'annual'
  return Math.round((isMonthly ? price : price / 12) * 100) / 100
}

export const withCalculatedArpa = (answers: Answers): Answers => {
  if (!isArpaCalculated(answers)) {
    return answers
  }
  const arpa = calculatedArpa(answers)
  return { ...answers, [ARPA]: arpa === null ? '' : String(arpa) }
}

export const isInvalidDollars = (question: FivePmQuestion, answers: Answers) => {
  const value = (answers[question.id] ?? '').trim()
  const isDollars =
    question.kind === 'dollars' || (question.kind === 'arpa' && !isArpaCalculated(answers))
  return isDollars && value !== '' && parseDollars(value) === null
}
