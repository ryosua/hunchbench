import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { MockedProvider } from '@apollo/client/testing/react'
import { GraphQLError } from 'graphql'
import type { MockedResponse } from '@apollo/client/testing'
import EvidenceDialog from './EvidenceDialog'
import { ruleFrom } from './evidenceRules'
import {
  CREATE_ANALYTICS_EVIDENCE,
  GET_EVIDENCE,
  GET_EVIDENCE_SUMMARIES,
  PREVIEW_ANALYTICS_EVIDENCE,
  UPDATE_ANALYTICS_EVIDENCE,
} from '../../graphql/analytics'
import type { Evidence } from '../../graphql/analyticsTypes'
import {
  gaConnection,
  providers,
  signUpEvidence,
  signUpResult,
  testCard,
} from '../Analytics/testFixtures'

const input = {
  title: 'Waitlist sign-ups',
  connectionId: 'conn-ga',
  query: {
    metrics: ['eventCount'],
    dimension: null,
    filters: [{ field: 'eventName', operator: 'equals', values: ['waitlist_signup'] }],
    limit: null,
  },
  startDate: '2026-11-03',
  endDate: null,
  rule: { kind: 'targetByDueDate', target: 100, minDays: 7 },
  externalUrl: null,
}

const refetchMocks: MockedResponse[] = [
  {
    request: { query: GET_EVIDENCE, variables: { testCardId: 'card-1' } },
    result: { data: { evidence: [signUpEvidence] } },
  },
  {
    request: { query: GET_EVIDENCE_SUMMARIES, variables: { canvasId: 'canvas-1' } },
    result: { data: { evidenceSummaries: [] } },
  },
]

const renderDialog = (mocks: MockedResponse[], onClose = vi.fn(), evidence?: Evidence) =>
  render(
    <MockedProvider mocks={mocks}>
      <EvidenceDialog
        open
        onClose={onClose}
        canvasId="canvas-1"
        testCard={testCard}
        connections={[gaConnection]}
        providers={providers}
        evidence={evidence}
      />
    </MockedProvider>
  )

const hasTypename = (value: unknown): boolean =>
  Array.isArray(value)
    ? value.some(hasTypename)
    : typeof value === 'object' && value !== null
      ? Object.entries(value).some(([key, entry]) => key === '__typename' || hasTypename(entry))
      : false

const cachedEvidence = {
  __typename: 'Evidence',
  ...signUpEvidence,
  analytics: {
    __typename: 'AnalyticsEvidence',
    ...signUpEvidence.analytics!,
    connection: { __typename: 'AnalyticsConnection', ...signUpEvidence.analytics!.connection },
    query: {
      __typename: 'AnalyticsQuery',
      metrics: ['eventCount'],
      dimension: 'sessionSource',
      filters: [
        { __typename: 'QueryFilter', field: 'eventName', operator: 'equals', values: ['sign_up'] },
      ],
      limit: null,
    },
    rule: {
      __typename: 'VerdictRule',
      kind: 'topRank',
      key: 'reddit',
      withinTop: 3,
      minDays: 7,
      match: 'exact',
    },
  },
} as unknown as Evidence

const cachedInput = {
  title: 'Waitlist sign-ups',
  connectionId: 'conn-ga',
  query: {
    metrics: ['eventCount'],
    dimension: 'sessionSource',
    filters: [{ field: 'eventName', operator: 'equals', values: ['sign_up'] }],
    limit: null,
  },
  startDate: '2026-11-03',
  endDate: null,
  rule: { kind: 'topRank', key: 'reddit', withinTop: 3, minDays: 7, match: 'exact' },
  externalUrl: null,
}

const capture = (calls: Record<string, unknown>[]) => (variables: Record<string, unknown>) => {
  calls.push(variables)
  return true
}

const fillForm = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByLabelText('Metric'))
  await user.click(await screen.findByRole('option', { name: 'Event count' }))
  await user.click(screen.getByRole('button', { name: 'Add filter' }))
  await user.type(screen.getByLabelText('Filter 1 field'), 'eventName')
  await user.tab()
  await user.type(screen.getByLabelText('Value'), 'waitlist_signup')
  await user.clear(screen.getByLabelText('From'))
  await user.type(screen.getByLabelText('From'), '2026-11-03')
  await user.type(screen.getByLabelText('Target'), '100')
  await user.type(screen.getByLabelText('Title'), 'Waitlist sign-ups')
}

describe('EvidenceDialog', () => {
  const user = userEvent.setup()

  it('previews the verdict before saving', async () => {
    renderDialog([
      {
        request: { query: PREVIEW_ANALYTICS_EVIDENCE, variables: { testCardId: 'card-1', input } },
        result: { data: { previewAnalyticsEvidence: { ...signUpResult, evidenceId: null } } },
      },
    ])
    await fillForm(user)

    await user.click(screen.getByRole('button', { name: 'Preview verdict' }))

    expect(
      await screen.findByText('62 so far, projected 108 by Dec 6 (target 100)')
    ).toBeInTheDocument()
    expect(screen.getByText('On track to validate')).toBeInTheDocument()
  })

  it('creates analytics evidence for the test card', async () => {
    const onClose = vi.fn()
    const createResult = vi.fn(() => ({ data: { createAnalyticsEvidence: signUpEvidence } }))
    renderDialog(
      [
        {
          request: { query: CREATE_ANALYTICS_EVIDENCE, variables: { testCardId: 'card-1', input } },
          result: createResult,
        },
        ...refetchMocks,
      ],
      onClose
    )
    expect(screen.getByRole('button', { name: 'Add evidence' })).toBeDisabled()

    await fillForm(user)
    await user.click(screen.getByRole('button', { name: 'Add evidence' }))

    await waitFor(() => expect(createResult).toHaveBeenCalled())
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('saves edited evidence without __typename from the cache', async () => {
    const onClose = vi.fn()
    const calls: Record<string, unknown>[] = []
    renderDialog(
      [
        {
          request: { query: UPDATE_ANALYTICS_EVIDENCE, variables: capture(calls) },
          result: { data: { updateAnalyticsEvidence: signUpEvidence } },
        },
        ...refetchMocks,
      ],
      onClose,
      cachedEvidence
    )

    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(calls[0]).toEqual({ id: 'evidence-1', input: cachedInput })
    expect(hasTypename(calls[0])).toBe(false)
  })

  it('previews edited evidence without __typename from the cache', async () => {
    const calls: Record<string, unknown>[] = []
    renderDialog(
      [
        {
          request: { query: PREVIEW_ANALYTICS_EVIDENCE, variables: capture(calls) },
          result: { data: { previewAnalyticsEvidence: { ...signUpResult, evidenceId: null } } },
        },
      ],
      vi.fn(),
      cachedEvidence
    )

    await user.click(screen.getByRole('button', { name: 'Preview verdict' }))

    expect(await screen.findByText('On track to validate')).toBeInTheDocument()
    expect(hasTypename(calls[0])).toBe(false)
  })

  it('shows a plain message when saving fails with a GraphQL error', async () => {
    renderDialog(
      [
        {
          request: { query: UPDATE_ANALYTICS_EVIDENCE, variables: () => true },
          result: {
            errors: [
              new GraphQLError(
                'Variable "$input" has invalid value at .query.filters[0]: Expected value of type "QueryFilterInput" not to include unknown field "__typename".',
                { extensions: { code: 'BAD_USER_INPUT' } }
              ),
            ],
          },
        },
      ],
      vi.fn(),
      cachedEvidence
    )

    await user.click(screen.getByRole('button', { name: 'Save' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(
      'Something went wrong saving your changes. Please try again. If it keeps happening, let us know.'
    )
    expect(alert.textContent).not.toMatch(/Variable "\$|Expected value of type|__typename|GraphQL/)
  })

  it('asks for a breakdown when the rule compares keys', async () => {
    renderDialog([])
    await user.click(screen.getByLabelText('Metric'))
    await user.click(await screen.findByRole('option', { name: 'Event count' }))
    await user.click(screen.getByLabelText('Verdict rule'))
    await user.click(await screen.findByRole('option', { name: 'Ranks in the top N' }))
    await user.type(screen.getByLabelText('Key'), 'reddit')

    expect(screen.getByLabelText('Break down by')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add evidence' })).toBeDisabled()
  })
})

describe('ruleFrom', () => {
  const blank = {
    kind: 'none' as const,
    target: '',
    minDays: '7',
    value: '',
    minSample: '',
    keys: '',
    atLeast: '40',
    key: '',
    withinTop: '3',
    otherKey: '',
    minCompleteWeeks: '1',
    match: 'exact' as const,
  }

  it('reads each rule from the form fields', () => {
    expect(ruleFrom(blank)).toBeNull()
    expect(ruleFrom({ ...blank, kind: 'atLeast', value: '50' })).toEqual({
      kind: 'atLeast',
      value: 50,
    })
    expect(
      ruleFrom({ ...blank, kind: 'shareOf', keys: 'law, hoa', minSample: '30', match: 'contains' })
    ).toEqual({
      kind: 'shareOf',
      keys: ['law', 'hoa'],
      atLeast: 0.4,
      minSample: 30,
      match: 'contains',
    })
    expect(ruleFrom({ ...blank, kind: 'beats', key: 'reddit', otherKey: 'google' })).toEqual({
      kind: 'beats',
      key: 'reddit',
      otherKey: 'google',
      minCompleteWeeks: 1,
      match: 'exact',
    })
  })

  it('flags missing or impossible values', () => {
    expect(ruleFrom({ ...blank, kind: 'targetByDueDate' })).toBe('invalid')
    expect(ruleFrom({ ...blank, kind: 'shareOf', keys: 'a', minSample: '1', atLeast: '140' })).toBe(
      'invalid'
    )
    expect(ruleFrom({ ...blank, kind: 'topRank', key: '' })).toBe('invalid')
  })
})
