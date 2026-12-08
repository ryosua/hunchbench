export type TestCardStatus = 'defined' | 'testing' | 'validated' | 'inconclusive' | 'invalidated'

export type AssumptionStatus =
  'NoEvidence' | 'EvidenceSupporting' | 'EvidenceRefuting' | 'EvidenceContradicting'

export type ValidationRules = {
  minValidatedForGreen: number
  invalidatedPercentageForRed: number
}

export type Assumption = {
  id: string
  content: string
  status: AssumptionStatus
  section: string
  testCards: TestCard[]
}

export type TestCard = {
  id: string
  hypothesis: string
  method: string
  criteria: string
  targetAudience: string
  status: TestCardStatus
  assumptionIds: string[]
  evidence: Evidence[]
}

export type Evidence = {
  id: string
  type: 'note' | 'audio' | 'image' | 'transcript'
  content: string
  supports: boolean
  testCardId: string
  createdAt: string
}

export type LeanCanvas = {
  id: string
  name: string
  assumptions: Assumption[]
  sections: {
    problemSection: Assumption[]
    solutionSection: Assumption[]
    metricsSection: Assumption[]
    valuePropositionSection: Assumption[]
    unfairAdvantageSection: Assumption[]
    channelsSection: Assumption[]
    customerSegmentsSection: Assumption[]
    costStructureSection: Assumption[]
    revenueStreamsSection: Assumption[]
  }
}
