import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { MockedProvider } from '@apollo/client/testing/react'
import type { MockedResponse } from '@apollo/client/testing'
import EvidenceDialog from './EvidenceDialog'
import { ruleFrom } from './evidenceRules'
import {
  CREATE_ANALYTICS_EVIDENCE,
  GET_EVIDENCE,
  GET_EVIDENCE_SUMMARIES,
  PREVIEW_ANALYTICS_EVIDENCE,
} from '../../graphql/analytics'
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

const renderDialog = (mocks: MockedResponse[], onClose = vi.fn()) =>
  render(
    <MockedProvider mocks={mocks}>
      <EvidenceDialog
        open
        onClose={onClose}
        canvasId="canvas-1"
        testCard={testCard}
        connections={[gaConnection]}
        providers={providers}
      />
    </MockedProvider>
  )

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
