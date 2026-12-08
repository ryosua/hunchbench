import { ARPA, BILLING_PERIOD, PRICE, PRICING_DETAILS, PRICING_TYPE } from './fivePmQuestions.js'

type Answers = Record<string, string>

export const MONTHS_PER_PAYMENT = 12

export const parseDollars = (value: string) => {
  const amount = Number(value.replace(/[$,\s]/g, ''))
  return value.trim() && Number.isFinite(amount) && amount >= 0 ? amount : null
}

const roundCents = (amount: number) => Math.round(amount * 100) / 100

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
  if (price === null) return null
  const isMonthly = answers[PRICING_TYPE] === 'subscription' && answers[BILLING_PERIOD] !== 'annual'
  return roundCents(isMonthly ? price : price / MONTHS_PER_PAYMENT)
}

export const withCalculatedArpa = (answers: Answers): Answers => {
  if (!isArpaCalculated(answers)) return answers
  const arpa = calculatedArpa(answers)
  return { ...answers, [ARPA]: arpa === null ? '' : String(arpa) }
}

export const keyMetricText = (answers: Answers) => {
  const arpa = parseDollars(answers[ARPA] ?? '')
  return arpa === null ? null : `ARPA(monthly) = ${formatDollars(arpa)}`
}

export const revenueStreamText = (answers: Answers) => {
  const price = parseDollars(answers[PRICE] ?? '')
  switch (answers[PRICING_TYPE]) {
    case 'subscription': {
      const period = answers[BILLING_PERIOD] === 'annual' ? 'year' : 'month'
      return price === null ? 'Subscription' : `Subscription at ${formatDollars(price)}/${period}`
    }
    case 'oneTime':
      return price === null ? 'One-time payment' : `One-time payment of ${formatDollars(price)}`
    case 'other':
      return answers[PRICING_DETAILS]?.trim() || 'Other pricing model'
    default:
      return null
  }
}
