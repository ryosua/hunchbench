import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MockedProvider } from '@apollo/client/testing/react'
import type { MockedResponse } from '@apollo/client/testing'
import { Link, RouterProvider, createMemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import FivePmFramework from './FivePmFramework'
import { GET_FIVE_PM_FRAMEWORK, SAVE_FIVE_PM_ANSWERS } from '../../graphql/fivePm'
import type { FivePmAnswer } from '../../graphql/fivePm'

const question = (id: string, prompt: string, canvasSection: string | null = null) => ({
  __typename: 'FivePmQuestion',
  id,
  prompt,
  hint: `Hint for ${prompt}`,
  kind: 'text',
  options: null,
  showWhen: null,
  canvasSection,
})

const sections = [
  {
    __typename: 'FivePmSection',
    id: 'problem',
    title: 'Problem',
    summary: 'Describe the problem.',
    questions: [
      question('problem.statement', 'What problem are you solving?', 'Problem'),
      question('problem.urgency', 'How urgent and important is this problem?'),
      question('problem.searching', 'Are people searching for a solution to this problem?'),
    ],
  },
  {
    __typename: 'FivePmSection',
    id: 'market',
    title: 'Market',
    summary: 'Size up the market.',
    questions: [question('market.competition', "What's your competition like?")],
  },
]

const QUESTION_IDS = [
  'problem.statement',
  'problem.urgency',
  'problem.searching',
  'market.competition',
]

const framework = (answers: FivePmAnswer[], updatedAt: string | null) => ({
  __typename: 'FivePmFramework',
  id: 'idea-1',
  ideaId: 'idea-1',
  sections,
  answers: answers.map((answer) => ({ __typename: 'FivePmAnswer', ...answer })),
  updatedAt,
})

const getMock = (
  answers: FivePmAnswer[] = [],
  updatedAt: string | null = null
): MockedResponse => ({
  request: { query: GET_FIVE_PM_FRAMEWORK, variables: { ideaId: 'idea-1' } },
  result: { data: { fivePmFramework: framework(answers, updatedAt) } },
})

const allAnswers = (answers: Record<string, string>) =>
  QUESTION_IDS.map((questionId) => ({ questionId, answer: answers[questionId] ?? '' }))

const renderFramework = (mocks: MockedResponse[]) => {
  const router = createMemoryRouter(
    [
      {
        path: '/validation',
        element: (
          <>
            <Link to="/canvas">Go to canvas</Link>
            <FivePmFramework ideaId="idea-1" canvasId="canvas-1" />
          </>
        ),
      },
      { path: '/canvas', element: <div>Canvas page</div> },
    ],
    { initialEntries: ['/validation'] }
  )
  return render(
    <MockedProvider mocks={mocks}>
      <RouterProvider router={router} />
    </MockedProvider>
  )
}

const urgencyField = () =>
  screen.findByRole('textbox', { name: 'How urgent and important is this problem?' })

describe('FivePmFramework', () => {
  it('shows each P with its questions in order', async () => {
    renderFramework([getMock()])

    const headings = await screen.findAllByRole('heading', { level: 3 })
    expect(headings.map((heading) => heading.textContent)).toEqual(['1. Problem', '2. Market'])
    expect(screen.getByText("Hint for What's your competition like?")).toBeInTheDocument()
    expect(screen.getByText('0 of 4 answered')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Not saved yet')
  })

  it('credits the 5 PM framework to its author', async () => {
    renderFramework([getMock()])

    expect(await screen.findByText(/5 PM framework from Rob Walling/)).toHaveTextContent(
      'Idea to Traction'
    )
  })

  it('fills in saved answers', async () => {
    renderFramework([
      getMock(
        [{ questionId: 'problem.urgency', answer: 'Very urgent' }],
        '2026-11-28T12:00:00.000Z'
      ),
    ])

    expect(await urgencyField()).toHaveValue('Very urgent')
    expect(screen.getByText('1 of 4 answered')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(/^Saved /)
    expect(screen.getByRole('button', { name: 'Save Answers' })).toBeDisabled()
  })

  it('saves the answers the user typed', async () => {
    const user = userEvent.setup()
    const saveMock: MockedResponse = {
      request: {
        query: SAVE_FIVE_PM_ANSWERS,
        variables: {
          ideaId: 'idea-1',
          answers: allAnswers({ 'market.competition': 'Two big players' }),
        },
      },
      result: {
        data: {
          saveFivePmAnswers: framework(
            [{ questionId: 'market.competition', answer: 'Two big players' }],
            '2026-11-28T12:00:00.000Z'
          ),
        },
      },
    }
    renderFramework([getMock(), saveMock])

    const competition = await screen.findByRole('textbox', {
      name: "What's your competition like?",
    })
    await user.type(competition, '  Two big players ')

    expect(screen.getByRole('status')).toHaveTextContent('Unsaved changes')
    await user.click(screen.getByRole('button', { name: 'Save Answers' }))

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/^Saved /))
    expect(screen.getByRole('button', { name: 'Save Answers' })).toBeDisabled()
    expect(competition).toHaveValue('  Two big players ')
  })

  it('shows an error when saving fails', async () => {
    const user = userEvent.setup()
    const saveMock: MockedResponse = {
      request: {
        query: SAVE_FIVE_PM_ANSWERS,
        variables: { ideaId: 'idea-1', answers: allAnswers({ 'problem.urgency': 'Urgent' }) },
      },
      error: new Error('Network down'),
    }
    renderFramework([getMock(), saveMock])

    await user.type(await urgencyField(), 'Urgent')
    await user.click(screen.getByRole('button', { name: 'Save Answers' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't save your answers. Something went wrong. Please try again."
    )
    expect(screen.getByRole('status')).toHaveTextContent('Unsaved changes')
  })

  it('shows an error when loading fails', async () => {
    renderFramework([
      {
        request: { query: GET_FIVE_PM_FRAMEWORK, variables: { ideaId: 'idea-1' } },
        error: new Error('Server unavailable'),
      },
    ])

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't load the framework. Something went wrong. Please try again."
    )
  })

  it('marks the questions that add to the canvas', async () => {
    renderFramework([getMock()])

    expect(
      await screen.findByText(
        'Hint for What problem are you solving? Adds to the canvas under Problem.'
      )
    ).toBeInTheDocument()
    expect(
      screen.getByText('Hint for How urgent and important is this problem?')
    ).toBeInTheDocument()
  })

  it('disables adding to the canvas until a canvas answer is saved', async () => {
    renderFramework([
      getMock(
        [{ questionId: 'problem.urgency', answer: 'Very urgent' }],
        '2026-11-28T12:00:00.000Z'
      ),
    ])

    await urgencyField()
    expect(screen.getByRole('button', { name: 'Add to Canvas' })).toBeDisabled()
  })

  it('enables adding to the canvas when a canvas answer is saved and nothing is unsaved', async () => {
    const user = userEvent.setup()
    renderFramework([
      getMock(
        [{ questionId: 'problem.statement', answer: 'Booking is chaotic' }],
        '2026-11-28T12:00:00.000Z'
      ),
    ])

    await urgencyField()
    expect(screen.getByRole('button', { name: 'Add to Canvas' })).toBeEnabled()

    await user.type(await urgencyField(), 'Urgent')
    expect(screen.getByRole('button', { name: 'Add to Canvas' })).toBeDisabled()
  })

  it('shows pricing questions for the chosen model and saves the calculated ARPA', async () => {
    const user = userEvent.setup()
    const pricingSections = [
      {
        __typename: 'FivePmSection',
        id: 'pricingModel',
        title: 'Pricing Model',
        summary: 'How will you make money?',
        questions: [
          {
            ...question('pricingModel.type', 'What will your pricing model be?', 'Revenue Streams'),
            kind: 'select',
            options: [
              { __typename: 'FivePmOption', value: 'subscription', label: 'Subscription' },
              { __typename: 'FivePmOption', value: 'oneTime', label: 'One-time payment' },
              { __typename: 'FivePmOption', value: 'other', label: 'Other' },
            ],
          },
          {
            ...question('pricingModel.price', 'What will you charge?'),
            kind: 'dollars',
            showWhen: {
              __typename: 'FivePmCondition',
              questionId: 'pricingModel.type',
              values: ['subscription', 'oneTime'],
            },
          },
          {
            ...question('pricingModel.model', 'Describe your pricing model'),
            showWhen: {
              __typename: 'FivePmCondition',
              questionId: 'pricingModel.type',
              values: ['other'],
            },
          },
          {
            ...question('pricingModel.arpa', 'What will be your ARPA?', 'Key Metrics'),
            kind: 'arpa',
            showWhen: {
              __typename: 'FivePmCondition',
              questionId: 'pricingModel.type',
              values: ['subscription', 'oneTime', 'other'],
            },
          },
        ],
      },
    ]
    const pricingFramework = (answers: FivePmAnswer[], updatedAt: string | null) => ({
      ...framework(answers, updatedAt),
      sections: pricingSections,
    })
    const saved = [
      { questionId: 'pricingModel.type', answer: 'oneTime' },
      { questionId: 'pricingModel.price', answer: '120' },
      { questionId: 'pricingModel.arpa', answer: '10' },
    ]
    renderFramework([
      {
        request: { query: GET_FIVE_PM_FRAMEWORK, variables: { ideaId: 'idea-1' } },
        result: { data: { fivePmFramework: pricingFramework([], null) } },
      },
      {
        request: {
          query: SAVE_FIVE_PM_ANSWERS,
          variables: {
            ideaId: 'idea-1',
            answers: [
              { questionId: 'pricingModel.type', answer: 'oneTime' },
              { questionId: 'pricingModel.price', answer: '120' },
              { questionId: 'pricingModel.model', answer: '' },
              { questionId: 'pricingModel.arpa', answer: '10' },
            ],
          },
        },
        result: {
          data: { saveFivePmAnswers: pricingFramework(saved, '2026-11-28T12:00:00.000Z') },
        },
      },
    ])

    const type = await screen.findByRole('combobox', { name: 'What will your pricing model be?' })
    expect(screen.queryByRole('textbox', { name: 'What will you charge?' })).not.toBeInTheDocument()
    expect(screen.getByText('0 of 1 answered')).toBeInTheDocument()

    await user.click(type)
    await user.click(screen.getByRole('option', { name: 'Other' }))
    expect(screen.getByRole('textbox', { name: 'Describe your pricing model' })).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'What will you charge?' })).not.toBeInTheDocument()

    await user.click(type)
    await user.click(screen.getByRole('option', { name: 'One-time payment' }))
    await user.type(screen.getByRole('textbox', { name: 'What will you charge?' }), '120')

    expect(screen.getByRole('textbox', { name: 'What will be your ARPA?' })).toHaveValue(
      '$10 per month'
    )
    expect(screen.getByText('3 of 3 answered')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save Answers' }))

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/^Saved /))
  })

  it('does not save a price that is not a dollar amount', async () => {
    const user = userEvent.setup()
    const dollarsSections = [
      {
        ...sections[0],
        questions: [
          { ...question('pricingModel.price', 'What will you charge?'), kind: 'dollars' },
        ],
      },
    ]
    renderFramework([
      {
        request: { query: GET_FIVE_PM_FRAMEWORK, variables: { ideaId: 'idea-1' } },
        result: {
          data: { fivePmFramework: { ...framework([], null), sections: dollarsSections } },
        },
      },
    ])

    await user.type(await screen.findByRole('textbox', { name: 'What will you charge?' }), 'ten')

    expect(screen.getByText('Enter a dollar amount, like 49 or 8.33.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save Answers' })).toBeDisabled()
  })

  it('leaves without a warning when there are no unsaved answers', async () => {
    const user = userEvent.setup()
    renderFramework([getMock()])

    await urgencyField()
    await user.click(screen.getByRole('link', { name: 'Go to canvas' }))

    expect(await screen.findByText('Canvas page')).toBeInTheDocument()
  })

  it('warns before leaving with unsaved answers and stays when asked to', async () => {
    const user = userEvent.setup()
    renderFramework([getMock()])

    await user.type(await urgencyField(), 'Urgent')
    await user.click(screen.getByRole('link', { name: 'Go to canvas' }))

    expect(await screen.findByRole('dialog', { name: 'Leave without saving?' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Keep Editing' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(await urgencyField()).toHaveValue('Urgent')
    expect(screen.queryByText('Canvas page')).not.toBeInTheDocument()
  })

  it('leaves and discards unsaved answers when confirmed', async () => {
    const user = userEvent.setup()
    renderFramework([getMock()])

    await user.type(await urgencyField(), 'Urgent')
    await user.click(screen.getByRole('link', { name: 'Go to canvas' }))
    await user.click(await screen.findByRole('button', { name: 'Leave Without Saving' }))

    expect(await screen.findByText('Canvas page')).toBeInTheDocument()
  })
})
