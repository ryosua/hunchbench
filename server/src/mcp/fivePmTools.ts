import type { CanvasTool } from './tools.js'
import { FIVE_PM_QUESTION_IDS } from '../fivePmQuestions.js'

const FRAMEWORK_FIELDS = `
  ideaId
  updatedAt
  sections { id title summary questions { id prompt hint kind options { value label } showWhen { questionId values } canvasSection } }
  answers { questionId answer }
`

const getFivePmFramework: CanvasTool = {
  name: 'get_five_pm_framework',
  description:
    "Read an idea's 5 PM pre-validation framework from the 2-Hour Validation tab: the six Ps (Problem, Purchaser, Pricing Model, Market, Product-Founder Fit, Pain to Validate) in order of importance, each with its questions, and the answers saved so far keyed by question id. Unanswered questions have no entry in answers.",
  kind: 'read',
  inputSchema: {
    type: 'object',
    properties: { ideaId: { type: 'string', description: 'The idea id' } },
    required: ['ideaId'],
    additionalProperties: false,
  },
  execute: (input, executor) =>
    executor(
      `
      query FivePmFramework($ideaId: ID!) {
        fivePmFramework(ideaId: $ideaId) { ${FRAMEWORK_FIELDS} }
      }
    `,
      { ideaId: input.ideaId }
    ),
}

const saveFivePmAnswers: CanvasTool = {
  name: 'save_five_pm_answers',
  description:
    "Save answers to questions in an idea's 5 PM pre-validation framework. Only the questions listed are changed, other answers are kept. An empty answer clears that question. Select questions take one of their option values (e.g. pricingModel.type is subscription, oneTime or other), and dollars and arpa questions take a plain US dollar amount. ARPA is calculated automatically from the price for subscription and one-time pricing, so only set it for other pricing. Use get_five_pm_framework first to see the questions and current answers.",
  kind: 'write',
  inputSchema: {
    type: 'object',
    properties: {
      ideaId: { type: 'string', description: 'The idea id' },
      answers: {
        type: 'array',
        minItems: 1,
        items: {
          type: 'object',
          properties: {
            questionId: {
              type: 'string',
              enum: FIVE_PM_QUESTION_IDS,
              description: 'The question id, e.g. problem.urgency',
            },
            answer: { type: 'string', description: 'The answer text, or empty to clear it' },
          },
          required: ['questionId', 'answer'],
          additionalProperties: false,
        },
      },
    },
    required: ['ideaId', 'answers'],
    additionalProperties: false,
  },
  execute: (input, executor) =>
    executor(
      `
      mutation SaveFivePmAnswers($ideaId: ID!, $answers: [FivePmAnswerInput!]!) {
        saveFivePmAnswers(ideaId: $ideaId, answers: $answers) { ${FRAMEWORK_FIELDS} }
      }
    `,
      { ideaId: input.ideaId, answers: input.answers }
    ),
}

const addFivePmAnswersToCanvas: CanvasTool = {
  name: 'add_five_pm_answers_to_canvas',
  description:
    "Add the saved 5 PM answers whose question has a canvasSection to the idea's lean canvas as new assumptions, one per answer, plus one Revenue Streams assumption built from the pricing answers and an ARPA(monthly) = $x Key Metrics assumption. Existing assumptions are never changed or removed, and answers already on the canvas in that section are skipped. Save answers with save_five_pm_answers first.",
  kind: 'write',
  inputSchema: {
    type: 'object',
    properties: { ideaId: { type: 'string', description: 'The idea id' } },
    required: ['ideaId'],
    additionalProperties: false,
  },
  execute: (input, executor) =>
    executor(
      `
      mutation AddFivePmAnswersToCanvas($ideaId: ID!) {
        addFivePmAnswersToCanvas(ideaId: $ideaId) { addedCount skippedCount }
      }
    `,
      { ideaId: input.ideaId }
    ),
}

export const fivePmTools: CanvasTool[] = [
  getFivePmFramework,
  saveFivePmAnswers,
  addFivePmAnswersToCanvas,
]
