import type { canvasSectionNames } from './sections.js'

export type FivePmQuestionKind = 'text' | 'select' | 'dollars' | 'arpa'

export type FivePmQuestion = {
  id: string
  prompt: string
  hint: string
  kind: FivePmQuestionKind
  options?: { value: string; label: string }[]
  showWhen?: { questionId: string; values: string[] }
  canvasSection?: (typeof canvasSectionNames)[number]
}

export const PRICING_TYPE = 'pricingModel.type'
export const PRICE = 'pricingModel.price'
export const BILLING_PERIOD = 'pricingModel.billingPeriod'
export const PRICING_DETAILS = 'pricingModel.model'
export const ARPA = 'pricingModel.arpa'

export type FivePmSection = {
  id: string
  title: string
  summary: string
  questions: FivePmQuestion[]
}

export const FIVE_PM_SECTIONS: FivePmSection[] = [
  {
    id: 'problem',
    title: 'Problem',
    summary: 'Describe the problem, not your idea. Your idea is only one way to solve it.',
    questions: [
      {
        id: 'problem.statement',
        prompt: 'What problem are you solving?',
        hint: 'Describe the problem your customers have, not your solution.',
        canvasSection: 'Problem',
        kind: 'text',
      },
      {
        id: 'problem.urgency',
        prompt: 'How urgent and important is this problem?',
        hint: 'Place it on the Eisenhower Matrix. Urgent and important problems are the most valuable.',
        kind: 'text',
      },
      {
        id: 'problem.searching',
        prompt: 'Are people searching for a solution to this problem?',
        hint: 'Filling existing demand is cheap, creating it is expensive. Note any search volume you find.',
        kind: 'text',
      },
    ],
  },
  {
    id: 'purchaser',
    title: 'Purchaser',
    summary: 'Get into the mindset of the person who will buy.',
    questions: [
      {
        id: 'purchaser.who',
        prompt: 'Who is the purchaser?',
        hint: 'The person or business that pays.',
        canvasSection: 'Customer Segments',
        kind: 'text',
      },
      {
        id: 'purchaser.adoption',
        prompt: 'Does this purchaser tend to adopt new technology?',
        hint: 'Some audiences try new tools all the time, others resist them.',
        kind: 'text',
      },
      {
        id: 'purchaser.abilityToPay',
        prompt: 'Does this purchaser have the ability to pay?',
        hint: 'Are they price sensitive, or do they have budget for software?',
        kind: 'text',
      },
      {
        id: 'purchaser.sophistication',
        prompt: "What is the purchaser's level of sophistication?",
        hint: 'Hobbyist or prosumer? Small business or enterprise?',
        kind: 'text',
      },
    ],
  },
  {
    id: 'pricingModel',
    title: 'Pricing Model',
    summary: 'How will you make money?',
    questions: [
      {
        id: 'pricingModel.willingToPay',
        prompt: 'Are people willing to pay to solve this problem?',
        hint: 'Check what competitors charge, or ask your market directly. Do not guess.',
        kind: 'text',
      },
      {
        id: PRICING_TYPE,
        prompt: 'What will your pricing model be?',
        hint: 'A subscription needs ongoing value that justifies recurring payments.',
        kind: 'select',
        options: [
          { value: 'subscription', label: 'Subscription' },
          { value: 'oneTime', label: 'One-time payment' },
          { value: 'other', label: 'Other' },
        ],
        canvasSection: 'Revenue Streams',
      },
      {
        id: PRICE,
        prompt: 'What will you charge?',
        hint: 'In US dollars.',
        kind: 'dollars',
        showWhen: { questionId: PRICING_TYPE, values: ['subscription', 'oneTime'] },
      },
      {
        id: BILLING_PERIOD,
        prompt: 'How often do customers pay?',
        hint: 'Monthly or annual billing.',
        kind: 'select',
        options: [
          { value: 'monthly', label: 'Per month' },
          { value: 'annual', label: 'Per year' },
        ],
        showWhen: { questionId: PRICING_TYPE, values: ['subscription'] },
      },
      {
        id: PRICING_DETAILS,
        prompt: 'Describe your pricing model',
        hint: 'Metered, pay as you go, revenue share, freemium?',
        showWhen: { questionId: PRICING_TYPE, values: ['other'] },
        kind: 'text',
      },
      {
        id: ARPA,
        prompt: 'What will be your average revenue per account (ARPA)?',
        hint: 'Average revenue per customer, per month, in US dollars. Your ARPA decides which marketing approaches you can afford.',
        kind: 'arpa',
        showWhen: { questionId: PRICING_TYPE, values: ['subscription', 'oneTime', 'other'] },
        canvasSection: 'Key Metrics',
      },
    ],
  },
  {
    id: 'market',
    title: 'Market',
    summary: 'Size up the reachable market and the competition in it.',
    questions: [
      {
        id: 'market.size',
        prompt: 'Is there a large enough market for this product?',
        hint: 'Think total reachable market. Competitor traffic, funding, customer counts and labor statistics help.',
        kind: 'text',
      },
      {
        id: 'market.reach',
        prompt: 'How will you reach customers in this market?',
        hint: 'What has worked for competitors, and what has not?',
        canvasSection: 'Channels',
        kind: 'text',
      },
      {
        id: 'market.maturity',
        prompt: 'Is the market early or mature? Growing, flat, or declining?',
        hint: 'Early markets can give you a tailwind but are hard to time.',
        kind: 'text',
      },
      {
        id: 'market.competition',
        prompt: "What's your competition like?",
        hint: 'List competitors and their pricing. No competition at all is a warning sign.',
        kind: 'text',
      },
    ],
  },
  {
    id: 'productFounderFit',
    title: 'Product–Founder Fit',
    summary: 'Are you the right person to build this, and will you stay with it?',
    questions: [
      {
        id: 'productFounderFit.advantage',
        prompt: 'What is your unique advantage?',
        hint: 'Skills, a strong network, or a relevant audience you already have.',
        canvasSection: 'Unfair Advantage',
        kind: 'text',
      },
      {
        id: 'productFounderFit.motivation',
        prompt: 'Why are you drawn to solve this problem?',
        hint: 'Passion or opportunity are both fine. Know which one it is.',
        kind: 'text',
      },
      {
        id: 'productFounderFit.customerBase',
        prompt: 'Do you want to serve this customer base?',
        hint: 'Picture working with these people for the next three, five or ten years.',
        kind: 'text',
      },
    ],
  },
  {
    id: 'painToValidate',
    title: 'Pain to Validate',
    summary: 'How hard will this idea be to validate?',
    questions: [
      {
        id: 'painToValidate.difficulty',
        prompt:
          'How hard will it be to get to an MVP, and to start conversations with potential customers?',
        hint: 'Consider how easy customers are to reach, how well they can describe the problem, and whether the product must exist to show its value.',
        kind: 'text',
      },
    ],
  },
]

export const FIVE_PM_QUESTION_IDS = FIVE_PM_SECTIONS.flatMap(({ questions }) =>
  questions.map(({ id }) => id)
)
