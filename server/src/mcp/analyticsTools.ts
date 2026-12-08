import type { CanvasTool } from './tools.js'

const str = (description: string) => ({ type: 'string', description })

const CONNECTION_FIELDS = `id provider providerLabel name description hasSecret lastCheckedAt lastError widgetCount evidenceCount keyMetricCount config { key value }`

const RESULT_FIELDS = `verdict headline stats { label value } target projection progress total window { startDate endDate } dataEnd error { kind message }`

const EVIDENCE_FIELDS = `id testCardId type title position analytics { connectionId connection { name providerLabel } query { metrics dimension filters { field operator values } limit } startDate endDate rule { kind target minDays value minSample keys atLeast key withinTop otherKey minCompleteWeeks match } externalUrl }`

const filtersProperty = {
  type: 'array',
  description:
    'Optional filters, all of which must match. Field names come from the provider filterFields (GA4 also accepts any dimension, e.g. customEvent:reason).',
  items: {
    type: 'object',
    properties: {
      field: str('Field to filter on, e.g. eventName'),
      operator: { type: 'string', enum: ['equals', 'contains', 'beginsWith', 'inList'] },
      values: {
        type: 'array',
        items: { type: 'string' },
        description: 'One value, or several for inList',
      },
    },
    required: ['field', 'operator', 'values'],
    additionalProperties: false,
  },
}

const queryProperties = {
  metrics: {
    type: 'array',
    items: { type: 'string' },
    description:
      'Metric names from list_analytics_providers. Evidence rules use the first metric. GA4 accepts any GA4 Data API metric name.',
  },
  dimension: str(
    'Optional dimension to break the metric down by, e.g. sessionSource, pagePath, query, customEvent:reason, status. Required by the shareOf, topRank and beats rules.'
  ),
  filters: filtersProperty,
  limit: { type: 'number', description: 'Optional number of rows to return for a dimension' },
}

const ruleProperty = {
  type: 'object',
  description: `Optional verdict rule that turns the metric into a suggested verdict. Leave out to show the metric for context only.
Kinds and their fields:
- targetByDueDate { target, minDays }: projects the total at the window end (the due date) from the pace so far. Validates when the projection reaches the target.
- atLeast { value, minSample? }: validates once the total reaches value, invalidates if the window ends below it.
- atMost { value, minSample? }: invalidates once the total goes over value, validates if the window ends at or under it.
- shareOf { keys, atLeast (0 to 1), minSample, match? }: share of the dimension rows matching keys. Invalidates if any other single key beats them combined.
- topRank { key, withinTop, minDays, match? }: validates when key ranks within the top N rows of the dimension.
- beats { key, otherKey, minCompleteWeeks, match? }: validates when key is at least otherKey in any complete Monday-to-Sunday week.
match is "exact" (default) or "contains", which groups every row whose key contains the text (e.g. "reddit" covers reddit and reddit.com).`,
  properties: {
    kind: {
      type: 'string',
      enum: ['targetByDueDate', 'atLeast', 'atMost', 'shareOf', 'topRank', 'beats'],
    },
    target: { type: 'number' },
    minDays: { type: 'number' },
    value: { type: 'number' },
    minSample: { type: 'number' },
    keys: { type: 'array', items: { type: 'string' } },
    atLeast: { type: 'number' },
    key: { type: 'string' },
    withinTop: { type: 'number' },
    otherKey: { type: 'string' },
    minCompleteWeeks: { type: 'number' },
    match: { type: 'string', enum: ['exact', 'contains'] },
  },
  required: ['kind'],
  additionalProperties: false,
}

const evidenceProperties = {
  title: str('Short title shown on the evidence, e.g. "Waitlist sign-ups"'),
  connectionId: str('The data source id, from list_analytics_connections'),
  ...queryProperties,
  startDate: str('First day of data to count, YYYY-MM-DD. Usually the day the test started.'),
  endDate: str('Optional last day, YYYY-MM-DD. Leave out to use the test card due date.'),
  rule: ruleProperty,
  externalUrl: str('Optional link to the source report, e.g. a GA4 exploration'),
}

const evidenceInput = (input: Record<string, unknown>) => ({
  title: input.title,
  connectionId: input.connectionId,
  query: {
    metrics: input.metrics,
    dimension: input.dimension ?? null,
    filters: input.filters ?? [],
    limit: input.limit ?? null,
  },
  startDate: input.startDate,
  endDate: input.endDate ?? null,
  rule: input.rule ?? null,
  externalUrl: input.externalUrl ?? null,
})

const evidenceRequired = ['title', 'connectionId', 'metrics', 'startDate']

const listAnalyticsProviders: CanvasTool = {
  name: 'list_analytics_providers',
  description:
    'List the analytics providers the app supports (Google Analytics 4, Google Search Console, Sender.net), with the settings each data source needs, the metric and dimension names to use in queries, and how long their data lags.',
  kind: 'read',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  execute: (_input, executor) =>
    executor(`
      query AnalyticsProviders {
        analyticsProviders {
          key label description lagDays setupHint
          configFields { key label placeholder required helperText }
          secretField { key label required helperText }
          metrics { value label format }
          dimensions { value label }
          filterFields { value label }
        }
      }
    `),
}

const listAnalyticsConnections: CanvasTool = {
  name: 'list_analytics_connections',
  description:
    'List the analytics data sources connected to an idea. Use their ids for queries, evidence and dashboard widgets. lastError shows a data source that is not working.',
  kind: 'read',
  inputSchema: {
    type: 'object',
    properties: { ideaId: str('The idea id, from list_ideas') },
    required: ['ideaId'],
    additionalProperties: false,
  },
  execute: (input, executor) =>
    executor(
      `query Connections($ideaId: ID!) { analyticsConnections(ideaId: $ideaId) { ${CONNECTION_FIELDS} } }`,
      { ideaId: input.ideaId }
    ),
}

const createAnalyticsConnection: CanvasTool = {
  name: 'create_analytics_connection',
  description:
    'Connect a new analytics data source to an idea and test it. Check list_analytics_providers for the config keys. Google providers use the server service account, so the user must give it access first. Sender.net needs an API token as secret; only pass one the user gave you for this purpose.',
  kind: 'write',
  inputSchema: {
    type: 'object',
    properties: {
      ideaId: str('The idea id, from list_ideas'),
      provider: { type: 'string', enum: ['googleAnalytics', 'searchConsole', 'sender'] },
      name: str('A name for the data source, e.g. the site domain'),
      config: {
        type: 'object',
        description:
          'Provider settings by key, e.g. { "propertyId": "123456789" } for GA4 or { "siteUrl": "sc-domain:example.com" } for Search Console',
        additionalProperties: { type: 'string' },
      },
      secret: str('API token for providers that need one (Sender.net). Stored encrypted.'),
    },
    required: ['ideaId', 'provider', 'name', 'config'],
    additionalProperties: false,
  },
  execute: (input, executor) =>
    executor(
      `mutation CreateConnection($ideaId: ID!, $input: AnalyticsConnectionInput!) {
        createAnalyticsConnection(ideaId: $ideaId, input: $input) { ${CONNECTION_FIELDS} }
      }`,
      {
        ideaId: input.ideaId,
        input: {
          provider: input.provider,
          name: input.name,
          config: Object.entries((input.config ?? {}) as Record<string, string>).map(
            ([key, value]) => ({ key, value: String(value) })
          ),
          secret: input.secret ?? null,
        },
      }
    ),
}

const runAnalyticsQuery: CanvasTool = {
  name: 'run_analytics_query',
  description:
    'Run an ad hoc query against a data source to explore what is tracked before setting up evidence, e.g. which event names, traffic sources or search queries exist. Returns totals (with the previous period of the same length), daily values and rows by dimension.',
  kind: 'read',
  inputSchema: {
    type: 'object',
    properties: {
      connectionId: str('The data source id'),
      ...queryProperties,
      startDate: str('YYYY-MM-DD'),
      endDate: str('YYYY-MM-DD'),
    },
    required: ['connectionId', 'metrics', 'startDate', 'endDate'],
    additionalProperties: false,
  },
  execute: async (input, executor) => {
    const data = (await executor(
      `query RunQuery($connectionId: ID!, $query: AnalyticsQueryInput!, $startDate: String!, $endDate: String!) {
        runAnalyticsQuery(connectionId: $connectionId, query: $query, startDate: $startDate, endDate: $endDate) {
          columns { metric label format }
          series { metric total previousTotal daily { date value } }
          rows { key values }
        }
      }`,
      {
        connectionId: input.connectionId,
        query: {
          metrics: input.metrics,
          dimension: input.dimension ?? null,
          filters: input.filters ?? [],
          limit: input.limit ?? null,
        },
        startDate: input.startDate,
        endDate: input.endDate,
      }
    )) as { runAnalyticsQuery: unknown }
    return data.runAnalyticsQuery
  },
}

const previewAnalyticsEvidence: CanvasTool = {
  name: 'preview_analytics_evidence',
  description:
    'Evaluate analytics evidence for a test card without saving it: runs the query and rule and returns the suggested verdict, headline and stats. Use it to check a query returns data and the rule reads sensibly before add_analytics_evidence.',
  kind: 'read',
  inputSchema: {
    type: 'object',
    properties: { testCardId: str('The test card id'), ...evidenceProperties },
    required: ['testCardId', ...evidenceRequired],
    additionalProperties: false,
  },
  execute: (input, executor) =>
    executor(
      `query Preview($testCardId: ID!, $input: AnalyticsEvidenceInput!) {
        previewAnalyticsEvidence(testCardId: $testCardId, input: $input) { ${RESULT_FIELDS} }
      }`,
      { testCardId: input.testCardId, input: evidenceInput(input) }
    ),
}

const addAnalyticsEvidence: CanvasTool = {
  name: 'add_analytics_evidence',
  description:
    'Attach analytics evidence to a test card: a metric from a connected data source, counted from startDate to the due date (or endDate), with an optional verdict rule. It shows behind the test tube button on the card and in Active tests on the dashboard. The data source must belong to the same idea as the test card.',
  kind: 'write',
  inputSchema: {
    type: 'object',
    properties: { testCardId: str('The test card id'), ...evidenceProperties },
    required: ['testCardId', ...evidenceRequired],
    additionalProperties: false,
  },
  execute: (input, executor) =>
    executor(
      `mutation AddEvidence($testCardId: ID!, $input: AnalyticsEvidenceInput!) {
        createAnalyticsEvidence(testCardId: $testCardId, input: $input) { ${EVIDENCE_FIELDS} }
      }`,
      { testCardId: input.testCardId, input: evidenceInput(input) }
    ),
}

const updateAnalyticsEvidence: CanvasTool = {
  name: 'update_analytics_evidence',
  description:
    'Replace the settings of existing analytics evidence. Send every field, as for add_analytics_evidence.',
  kind: 'write',
  inputSchema: {
    type: 'object',
    properties: { evidenceId: str('The evidence id'), ...evidenceProperties },
    required: ['evidenceId', ...evidenceRequired],
    additionalProperties: false,
  },
  execute: (input, executor) =>
    executor(
      `mutation UpdateEvidence($id: ID!, $input: AnalyticsEvidenceInput!) {
        updateAnalyticsEvidence(id: $id, input: $input) { ${EVIDENCE_FIELDS} }
      }`,
      { id: input.evidenceId, input: evidenceInput(input) }
    ),
}

const deleteEvidence: CanvasTool = {
  name: 'delete_evidence',
  description: 'Remove a piece of evidence from its test card.',
  kind: 'write',
  inputSchema: {
    type: 'object',
    properties: { evidenceId: str('The evidence id') },
    required: ['evidenceId'],
    additionalProperties: false,
  },
  execute: (input, executor) =>
    executor(`mutation DeleteEvidence($id: ID!) { deleteEvidence(id: $id) { id } }`, {
      id: input.evidenceId,
    }),
}

const getTestCardEvidence: CanvasTool = {
  name: 'get_test_card_evidence',
  description:
    'Read the evidence attached to a test card with the current numbers and suggested verdict for each piece.',
  kind: 'read',
  inputSchema: {
    type: 'object',
    properties: { testCardId: str('The test card id') },
    required: ['testCardId'],
    additionalProperties: false,
  },
  execute: async (input, executor) => {
    const data = (await executor(
      `query Evidence($testCardId: ID!) { evidence(testCardId: $testCardId) { ${EVIDENCE_FIELDS} } }`,
      { testCardId: input.testCardId }
    )) as { evidence: { id: string; type: string }[] }
    return Promise.all(
      data.evidence.map(async (item) => {
        if (item.type !== 'analytics') return item
        const result = (await executor(
          `query Result($id: ID!) { evidenceResult(evidenceId: $id) { ${RESULT_FIELDS} } }`,
          { id: item.id }
        )) as { evidenceResult: unknown }
        return { ...item, result: result.evidenceResult }
      })
    )
  },
}

const getActiveTests: CanvasTool = {
  name: 'get_active_tests',
  description:
    'List the test cards in Testing for a canvas with their evidence count, combined suggested verdict and lead headline.',
  kind: 'read',
  inputSchema: {
    type: 'object',
    properties: { canvasId: str('The canvas id') },
    required: ['canvasId'],
    additionalProperties: false,
  },
  execute: (input, executor) =>
    executor(
      `query ActiveTests($canvasId: ID!) {
        activeTests(canvasId: $canvasId) {
          testCard { id description dueDate successCriteria }
          evidenceCount verdict headline progress providers
        }
      }`,
      { canvasId: input.canvasId }
    ),
}

const getDashboard: CanvasTool = {
  name: 'get_dashboard',
  description:
    'Read the dashboard of an idea: its widgets and, for each analytics widget, the totals over the last rangeDays days compared with the period before, plus top rows for top lists.',
  kind: 'read',
  inputSchema: {
    type: 'object',
    properties: {
      ideaId: str('The idea id, from list_ideas'),
      rangeDays: { type: 'number', enum: [7, 28, 90], description: 'Defaults to 28' },
    },
    required: ['ideaId'],
    additionalProperties: false,
  },
  execute: async (input, executor) => {
    const rangeDays = (input.rangeDays as number | undefined) ?? 28
    const data = (await executor(
      `query Dashboard($ideaId: ID!) {
        dashboard(ideaId: $ideaId) {
          id rangeDays
          widgets { id type title width connectionId query { metrics dimension filters { field operator values } limit } }
        }
      }`,
      { ideaId: input.ideaId }
    )) as { dashboard: { widgets: { id: string; type: string }[] } }
    const widgets = await Promise.all(
      data.dashboard.widgets.map(async (widget) => {
        if (widget.type === 'activeTests' || widget.type === 'keyMetrics') return widget
        const result = (await executor(
          `query WidgetData($id: ID!, $rangeDays: Int!) {
            widgetData(widgetId: $id, rangeDays: $rangeDays) {
              error { kind message } range { startDate endDate }
              series { metric label total previousTotal }
              rows { key values }
            }
          }`,
          { id: widget.id, rangeDays }
        )) as { widgetData: unknown }
        return { ...widget, data: result.widgetData }
      })
    )
    return { ...data.dashboard, rangeDays, widgets }
  },
}

const addDashboardWidget: CanvasTool = {
  name: 'add_dashboard_widget',
  description:
    'Add a widget to the end of the dashboard of an idea. statGroup shows totals against the previous period, timeSeries charts the first metric by day, topList ranks rows of a dimension, activeTests lists the test cards in Testing, keyMetrics lists every Key Metrics assumption with its live value or as text (activeTests and keyMetrics need no data source).',
  kind: 'write',
  inputSchema: {
    type: 'object',
    properties: {
      ideaId: str('The idea id, from list_ideas'),
      type: {
        type: 'string',
        enum: ['statGroup', 'timeSeries', 'topList', 'activeTests', 'keyMetrics'],
      },
      title: str('Widget title'),
      width: { type: 'number', enum: [6, 12], description: '6 for half width, 12 for full width' },
      connectionId: str('The data source id. Not needed for activeTests or keyMetrics.'),
      ...queryProperties,
      flagAnomalies: {
        type: 'boolean',
        description:
          'For timeSeries: mark days more than 2 standard deviations from the 28-day mean',
      },
    },
    required: ['ideaId', 'type', 'title', 'width'],
    additionalProperties: false,
  },
  execute: (input, executor) =>
    executor(
      `mutation AddWidget($ideaId: ID!, $input: DashboardWidgetInput!) {
        addDashboardWidget(ideaId: $ideaId, input: $input) { id type title width position }
      }`,
      {
        ideaId: input.ideaId,
        input: {
          type: input.type,
          title: input.title,
          width: input.width,
          connectionId: input.connectionId ?? null,
          query: input.metrics
            ? {
                metrics: input.metrics,
                dimension: input.dimension ?? null,
                filters: input.filters ?? [],
                limit: input.limit ?? null,
              }
            : null,
          flagAnomalies: input.flagAnomalies ?? false,
        },
      }
    ),
}

const removeDashboardWidget: CanvasTool = {
  name: 'remove_dashboard_widget',
  description: 'Remove a widget from a dashboard.',
  kind: 'write',
  inputSchema: {
    type: 'object',
    properties: { widgetId: str('The widget id') },
    required: ['widgetId'],
    additionalProperties: false,
  },
  execute: (input, executor) =>
    executor(`mutation RemoveWidget($id: ID!) { removeDashboardWidget(id: $id) { id } }`, {
      id: input.widgetId,
    }),
}

const KEY_METRIC_VALUE_FIELDS = `metric label format aggregation rangeDays value formatted previousValue asOf range { startDate endDate } error { kind message }`

const setKeyMetricSource: CanvasTool = {
  name: 'set_key_metric_source',
  description:
    'Tie a Key Metrics assumption to a live metric from one of the data sources of its idea, so the card and the dashboard show its current value next to the text. Replaces any earlier source. Only assumptions in the Key Metrics section can be tied. Use run_analytics_query first to check the metric and filters return the number you expect. The assumption text stays as it is.',
  kind: 'write',
  inputSchema: {
    type: 'object',
    properties: {
      assumptionId: str('The Key Metrics assumption id, from get_canvas'),
      connectionId: str('The data source id, from list_analytics_connections'),
      metric: str('One metric name from list_analytics_providers, e.g. newSubscribers'),
      filters: filtersProperty,
      aggregation: {
        type: 'string',
        enum: ['total', 'latest'],
        description:
          'total sums the metric over the last rangeDays days (e.g. sign-ups in the last 30 days). latest shows the most recent daily value (e.g. active subscribers now).',
      },
      rangeDays: {
        type: 'number',
        description: 'Days counted for a total, 1 to 365. Defaults to 28. Ignored for latest.',
      },
    },
    required: ['assumptionId', 'connectionId', 'metric', 'aggregation'],
    additionalProperties: false,
  },
  execute: (input, executor) =>
    executor(
      `mutation SetKeyMetric($assumptionId: ID!, $input: AssumptionMetricInput!) {
        setAssumptionMetric(assumptionId: $assumptionId, input: $input) {
          id description
          metric { connectionId query { metrics filters { field operator values } } aggregation rangeDays }
        }
      }`,
      {
        assumptionId: input.assumptionId,
        input: {
          connectionId: input.connectionId,
          query: { metrics: [input.metric], filters: input.filters ?? [] },
          aggregation: input.aggregation,
          rangeDays: input.rangeDays ?? null,
        },
      }
    ),
}

const clearKeyMetricSource: CanvasTool = {
  name: 'clear_key_metric_source',
  description:
    'Remove the live metric from a key metric, so it shows as plain text again. The assumption itself is kept.',
  kind: 'write',
  inputSchema: {
    type: 'object',
    properties: { assumptionId: str('The assumption id') },
    required: ['assumptionId'],
    additionalProperties: false,
  },
  execute: (input, executor) =>
    executor(
      `mutation ClearKeyMetric($assumptionId: ID!) {
        clearAssumptionMetric(assumptionId: $assumptionId) { id description metric { connectionId } }
      }`,
      { assumptionId: input.assumptionId }
    ),
}

const getKeyMetrics: CanvasTool = {
  name: 'get_key_metrics',
  description:
    'Read every assumption in the Key Metrics section of a canvas. Assumptions tied to a data source come with their current live value; the others are manual key metrics and have value null.',
  kind: 'read',
  inputSchema: {
    type: 'object',
    properties: { canvasId: str('The canvas id') },
    required: ['canvasId'],
    additionalProperties: false,
  },
  execute: async (input, executor) => {
    const data = (await executor(
      `query KeyMetrics($canvasId: ID!) {
        keyMetrics(canvasId: $canvasId) {
          assumption { id description }
          providerLabel
          value { ${KEY_METRIC_VALUE_FIELDS} }
        }
      }`,
      { canvasId: input.canvasId }
    )) as { keyMetrics: unknown }
    return data.keyMetrics
  },
}

export const analyticsTools: CanvasTool[] = [
  listAnalyticsProviders,
  listAnalyticsConnections,
  createAnalyticsConnection,
  runAnalyticsQuery,
  previewAnalyticsEvidence,
  addAnalyticsEvidence,
  updateAnalyticsEvidence,
  deleteEvidence,
  getTestCardEvidence,
  getActiveTests,
  setKeyMetricSource,
  clearKeyMetricSource,
  getKeyMetrics,
  getDashboard,
  addDashboardWidget,
  removeDashboardWidget,
]
