import { gql } from '@apollo/client'

const CONNECTION_FIELDS = `
    id
    ideaId
    provider
    providerLabel
    name
    description
    config {
      key
      value
    }
    hasSecret
    lastCheckedAt
    lastError
    lastErrorKind
    widgetCount
    evidenceCount
    keyMetricCount
`

const QUERY_FIELDS = `
    metrics
    dimension
    filters {
      field
      operator
      values
    }
    limit
`

const WIDGET_FIELDS = `
    id
    type
    title
    position
    width
    connectionId
    query {
      ${QUERY_FIELDS}
    }
    flagAnomalies
`

const EVIDENCE_FIELDS = `
    id
    testCardId
    type
    title
    position
    analytics {
      connectionId
      connection {
        id
        name
        provider
        providerLabel
      }
      query {
        ${QUERY_FIELDS}
      }
      startDate
      endDate
      rule {
        kind
        target
        minDays
        value
        minSample
        keys
        atLeast
        key
        withinTop
        otherKey
        minCompleteWeeks
        match
      }
      externalUrl
    }
`

const RESULT_FIELDS = `
    evidenceId
    verdict
    headline
    stats {
      label
      value
    }
    target
    projection
    progress
    total
    format
    error {
      kind
      message
      provider
      subject
      subjectType
    }
    window {
      startDate
      endDate
    }
    dataEnd
    daily {
      date
      value
    }
    fetchedAt
`

export const GET_ANALYTICS_PROVIDERS = gql`
  query GetAnalyticsProviders {
    analyticsProviders {
      key
      label
      description
      configFields {
        key
        label
        placeholder
        required
        helperText
      }
      secretField {
        key
        label
        placeholder
        required
        helperText
      }
      metrics {
        value
        label
        format
      }
      dimensions {
        value
        label
        format
      }
      filterFields {
        value
        label
        format
      }
      setupHint
      lagDays
    }
  }
`

export const GET_ANALYTICS_CONNECTIONS = gql`
  query GetAnalyticsConnections($ideaId: ID!) {
    analyticsConnections(ideaId: $ideaId) {
      ${CONNECTION_FIELDS}
    }
  }
`

export const GET_DASHBOARD = gql`
  query GetDashboard($ideaId: ID!) {
    dashboard(ideaId: $ideaId) {
      id
      ideaId
      rangeDays
      widgets {
        ${WIDGET_FIELDS}
      }
    }
  }
`

export const GET_WIDGET_DATA = gql`
  query GetWidgetData($widgetId: ID!, $rangeDays: Int!, $refresh: Boolean) {
    widgetData(widgetId: $widgetId, rangeDays: $rangeDays, refresh: $refresh) {
      widgetId
      error {
        kind
        message
        provider
        subject
        subjectType
      }
      range {
        startDate
        endDate
      }
      previousRange {
        startDate
        endDate
      }
      fetchedAt
      columns {
        metric
        label
        format
      }
      series {
        metric
        label
        format
        total
        previousTotal
        daily {
          date
          value
          mean
          anomaly
        }
      }
      rows {
        key
        values
      }
    }
  }
`

export const GET_ACTIVE_TESTS = gql`
  query GetActiveTests($canvasId: ID!, $refresh: Boolean) {
    activeTests(canvasId: $canvasId, refresh: $refresh) {
      testCard {
        id
        description
        dueDate
        successCriteria
      }
      evidenceCount
      verdict
      headline
      progress
      providers
    }
  }
`

export const GET_EVIDENCE = gql`
  query GetEvidence($testCardId: ID!) {
    evidence(testCardId: $testCardId) {
      ${EVIDENCE_FIELDS}
    }
  }
`

export const GET_EVIDENCE_RESULT = gql`
  query GetEvidenceResult($evidenceId: ID!, $refresh: Boolean) {
    evidenceResult(evidenceId: $evidenceId, refresh: $refresh) {
      ${RESULT_FIELDS}
    }
  }
`

export const PREVIEW_ANALYTICS_EVIDENCE = gql`
  query PreviewAnalyticsEvidence($testCardId: ID!, $input: AnalyticsEvidenceInput!) {
    previewAnalyticsEvidence(testCardId: $testCardId, input: $input) {
      ${RESULT_FIELDS}
    }
  }
`

export const GET_EVIDENCE_SUMMARIES = gql`
  query GetEvidenceSummaries($canvasId: ID!) {
    evidenceSummaries(canvasId: $canvasId) {
      testCardId
      count
      verdict
    }
  }
`

export const CREATE_ANALYTICS_CONNECTION = gql`
  mutation CreateAnalyticsConnection($ideaId: ID!, $input: AnalyticsConnectionInput!) {
    createAnalyticsConnection(ideaId: $ideaId, input: $input) {
      ${CONNECTION_FIELDS}
    }
  }
`

export const UPDATE_ANALYTICS_CONNECTION = gql`
  mutation UpdateAnalyticsConnection($id: ID!, $input: AnalyticsConnectionInput!) {
    updateAnalyticsConnection(id: $id, input: $input) {
      ${CONNECTION_FIELDS}
    }
  }
`

export const DELETE_ANALYTICS_CONNECTION = gql`
  mutation DeleteAnalyticsConnection($id: ID!) {
    deleteAnalyticsConnection(id: $id) {
      id
    }
  }
`

export const TEST_ANALYTICS_CONNECTION_SETTINGS = gql`
  mutation TestAnalyticsConnectionSettings(
    $ideaId: ID!
    $id: ID
    $input: AnalyticsConnectionInput!
  ) {
    testAnalyticsConnectionSettings(ideaId: $ideaId, id: $id, input: $input) {
      ok
      message
      errorKind
    }
  }
`

export const ADD_DASHBOARD_WIDGET = gql`
  mutation AddDashboardWidget($ideaId: ID!, $input: DashboardWidgetInput!) {
    addDashboardWidget(ideaId: $ideaId, input: $input) {
      ${WIDGET_FIELDS}
    }
  }
`

export const UPDATE_DASHBOARD_WIDGET = gql`
  mutation UpdateDashboardWidget($id: ID!, $input: DashboardWidgetInput!) {
    updateDashboardWidget(id: $id, input: $input) {
      ${WIDGET_FIELDS}
    }
  }
`

export const REMOVE_DASHBOARD_WIDGET = gql`
  mutation RemoveDashboardWidget($id: ID!) {
    removeDashboardWidget(id: $id) {
      id
    }
  }
`

export const REORDER_DASHBOARD_WIDGETS = gql`
  mutation ReorderDashboardWidgets($ideaId: ID!, $widgetIds: [ID!]!) {
    reorderDashboardWidgets(ideaId: $ideaId, widgetIds: $widgetIds) {
      id
    }
  }
`

export const SET_DASHBOARD_RANGE = gql`
  mutation SetDashboardRange($ideaId: ID!, $rangeDays: Int!) {
    setDashboardRange(ideaId: $ideaId, rangeDays: $rangeDays) {
      id
      rangeDays
    }
  }
`

export const ADD_PRESET_WIDGETS = gql`
  mutation AddPresetWidgets($ideaId: ID!, $connectionId: ID) {
    addPresetWidgets(ideaId: $ideaId, connectionId: $connectionId) {
      id
    }
  }
`

export const CREATE_ANALYTICS_EVIDENCE = gql`
  mutation CreateAnalyticsEvidence($testCardId: ID!, $input: AnalyticsEvidenceInput!) {
    createAnalyticsEvidence(testCardId: $testCardId, input: $input) {
      ${EVIDENCE_FIELDS}
    }
  }
`

export const UPDATE_ANALYTICS_EVIDENCE = gql`
  mutation UpdateAnalyticsEvidence($id: ID!, $input: AnalyticsEvidenceInput!) {
    updateAnalyticsEvidence(id: $id, input: $input) {
      ${EVIDENCE_FIELDS}
    }
  }
`

export const DELETE_EVIDENCE = gql`
  mutation DeleteEvidence($id: ID!) {
    deleteEvidence(id: $id) {
      id
    }
  }
`

const KEY_METRIC_VALUE_FIELDS = `
    assumptionId
    metric
    label
    format
    aggregation
    rangeDays
    value
    formatted
    previousValue
    asOf
    range {
      startDate
      endDate
    }
    error {
      kind
      message
      provider
      subject
      subjectType
    }
    fetchedAt
`

export const GET_KEY_METRIC_VALUE = gql`
  query GetKeyMetricValue($assumptionId: ID!, $refresh: Boolean) {
    keyMetricValue(assumptionId: $assumptionId, refresh: $refresh) {
      ${KEY_METRIC_VALUE_FIELDS}
    }
  }
`

export const GET_KEY_METRICS = gql`
  query GetKeyMetrics($canvasId: ID!, $refresh: Boolean) {
    keyMetrics(canvasId: $canvasId, refresh: $refresh) {
      assumption {
        id
        description
      }
      provider
      providerLabel
      value {
        ${KEY_METRIC_VALUE_FIELDS}
      }
    }
  }
`

const ASSUMPTION_METRIC_FIELDS = `
    id
    metric {
      connectionId
      connection {
        id
        name
        provider
        providerLabel
      }
      query {
        metrics
        filters {
          field
          operator
          values
        }
      }
      aggregation
      rangeDays
    }
`

export const SET_ASSUMPTION_METRIC = gql`
  mutation SetAssumptionMetric($assumptionId: ID!, $input: AssumptionMetricInput!) {
    setAssumptionMetric(assumptionId: $assumptionId, input: $input) {
      ${ASSUMPTION_METRIC_FIELDS}
    }
  }
`

export const CLEAR_ASSUMPTION_METRIC = gql`
  mutation ClearAssumptionMetric($assumptionId: ID!) {
    clearAssumptionMetric(assumptionId: $assumptionId) {
      ${ASSUMPTION_METRIC_FIELDS}
    }
  }
`
