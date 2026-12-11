import type {
  AnalyticsConnection,
  AnalyticsProviderInfo,
  QueryFilter,
} from '../../graphql/analyticsTypes'

export type QueryValue = {
  connectionId: string
  metrics: string[]
  dimension: string
  filters: QueryFilter[]
}

export const providerOf = (
  connections: AnalyticsConnection[],
  providers: AnalyticsProviderInfo[],
  connectionId: string
) => {
  const connection = connections.find((candidate) => candidate.id === connectionId)
  return providers.find((provider) => provider.key === connection?.provider)
}

export const toQueryFilterInput = ({ field, operator, values }: QueryFilter): QueryFilter => ({
  field,
  operator,
  values: [...values],
})

export const cleanFilters = (filters: QueryFilter[]) =>
  filters
    .map(toQueryFilterInput)
    .map((filter) => ({
      ...filter,
      field: filter.field.trim(),
      values: filter.values.map((part) => part.trim()).filter(Boolean),
    }))
    .filter((filter) => filter.field && filter.values.length)
