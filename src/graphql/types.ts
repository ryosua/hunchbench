import type { FilterOperator, KeyMetricAggregation } from './analyticsTypes'

export type TestCardStub = {
  __typename?: 'TestCard'
  id: string
}

export type AssumptionStatus =
  'NoEvidence' | 'EvidenceSupporting' | 'EvidenceRefuting' | 'EvidenceContradicting'

export type AssumptionNote = {
  __typename?: 'AssumptionNote'
  id: string
  content: string
  createdAt: string
  updatedAt: string
  assumptionId: string
}

export type Fact = {
  __typename?: 'Fact'
  id: string
  text: string
  supports: boolean
  sources: string[]
  createdAt: string
  updatedAt: string
  assumptionId: string
}

export type AssumptionMetric = {
  __typename?: 'AssumptionMetric'
  connectionId: string
  connection: {
    __typename?: 'AnalyticsConnection'
    id: string
    name: string
    provider: string
    providerLabel: string
  }
  query: {
    __typename?: 'AnalyticsQuery'
    metrics: string[]
    filters: { field: string; operator: FilterOperator; values: string[] }[]
  }
  aggregation: KeyMetricAggregation
  rangeDays: number
}

export type Assumption = {
  __typename?: 'Assumption'
  id: string
  description: string
  status: AssumptionStatus
  position: number
  canvasSectionId: string
  testCards: TestCardStub[]
  notes: AssumptionNote[]
  facts: Fact[]
  metric?: AssumptionMetric | null
}

export type Idea = {
  __typename?: 'Idea'
  id: string
  name: string
  description: string | null
  isDefault: boolean
  assumptionCount: number
  canvas: { __typename?: 'Canvas'; id: string }
}

export type Canvas = {
  __typename?: 'Canvas'
  id: string
  sections: CanvasSection[]
}

export type CanvasSection = {
  __typename?: 'CanvasSection'
  id: string
  name: string
  content: string | null
  canvasId: string
  assumptions: Assumption[]
}

export type TestCardNote = {
  __typename?: 'TestCardNote'
  id: string
  content: string
  createdAt: string
  updatedAt: string
  testCardId: string
}

export type GetIdeasQueryResult = {
  ideas: Idea[]
}

export type GetCanvasDataQueryResult = {
  canvas: Canvas
}

export type GetCanvasSectionsQueryResult = {
  canvasSections: CanvasSection[]
}

export type TestCard = {
  __typename?: 'TestCard'
  id: string
  description: string
  hypothesis: string
  method: string
  criteria: string
  successCriteria: string
  targetAudience: string | null
  dueDate: string | null
  cost: number | null
  status: string
  position: number
  results: string | null
  learning: string | null
  assumptionId: string
  notes: TestCardNote[]
}

export type GetTestCardsDataQueryResult = {
  testCards: TestCard[]
  assumption?: Assumption | null
}
