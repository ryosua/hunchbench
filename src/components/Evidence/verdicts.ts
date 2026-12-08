import type { Verdict } from '../../graphql/analyticsTypes'
import type { TestCardStatus } from '../../types'
import type { Tone } from '../../theme/tokens'

export const VERDICT_LABEL: Record<Verdict, string> = {
  onTrackToValidate: 'On track to validate',
  onTrackToInvalidate: 'On track to invalidate',
  inconclusive: 'Inconclusive',
  notEnoughData: 'Not enough data',
}

export const VERDICT_TONE: Record<Verdict, Tone> = {
  onTrackToValidate: 'success',
  onTrackToInvalidate: 'error',
  inconclusive: 'warning',
  notEnoughData: 'neutral',
}

export const VERDICT_STATUS: Record<Verdict, TestCardStatus | null> = {
  onTrackToValidate: 'validated',
  onTrackToInvalidate: 'invalidated',
  inconclusive: 'inconclusive',
  notEnoughData: null,
}

export const STATUS_LABEL: Record<TestCardStatus, string> = {
  defined: 'Defined',
  testing: 'Testing',
  validated: 'Validated',
  inconclusive: 'Inconclusive',
  invalidated: 'Invalidated',
}

export const isVerdict = (value: unknown): value is Verdict =>
  typeof value === 'string' && value in VERDICT_LABEL
