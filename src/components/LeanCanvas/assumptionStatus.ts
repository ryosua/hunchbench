import type { AssumptionStatus } from 'types'
import type { Tone } from 'theme/tokens'

type StatusMeta = {
  label: string
  tone: Tone
}

export const assumptionStatuses: Record<AssumptionStatus, StatusMeta> = {
  NoEvidence: { label: 'No evidence', tone: 'neutral' },
  EvidenceSupporting: { label: 'Supporting Evidence', tone: 'success' },
  EvidenceContradicting: { label: 'Mixed evidence', tone: 'warning' },
  EvidenceRefuting: { label: 'Contradicting Evidence', tone: 'error' },
}

export const assumptionStatusMeta = (status: string): StatusMeta =>
  assumptionStatuses[status as AssumptionStatus] ?? assumptionStatuses.NoEvidence
