import { z } from 'zod'
import type { AnalyticsQuery, VerdictRule } from './types.js'

const filterSchema = z.object({
  field: z.string().min(1),
  operator: z.enum(['equals', 'contains', 'beginsWith', 'inList']),
  values: z.array(z.string()).min(1),
})

export const querySchema = z.object({
  metrics: z.array(z.string().min(1)).min(1).max(8),
  dimension: z.string().min(1).nullish(),
  filters: z.array(filterSchema).max(10).optional(),
  limit: z.number().int().min(1).max(1000).nullish(),
})

const positive = z.number().min(0)

const match = z.enum(['exact', 'contains']).optional()

export const ruleSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('targetByDueDate'),
    target: positive,
    minDays: z.number().int().min(0),
  }),
  z.object({ kind: z.literal('atLeast'), value: positive, minSample: positive.optional() }),
  z.object({ kind: z.literal('atMost'), value: positive, minSample: positive.optional() }),
  z.object({
    kind: z.literal('shareOf'),
    keys: z.array(z.string().min(1)).min(1),
    atLeast: z.number().min(0).max(1),
    minSample: positive,
    match,
  }),
  z.object({
    kind: z.literal('topRank'),
    key: z.string().min(1),
    withinTop: z.number().int().min(1),
    minDays: z.number().int().min(0),
    match,
  }),
  z.object({
    kind: z.literal('beats'),
    key: z.string().min(1),
    otherKey: z.string().min(1),
    minCompleteWeeks: z.number().int().min(0),
    match,
  }),
])

const withoutNulls = (value: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(value).filter(([, entry]) => entry !== null && entry !== undefined)
  )

const messageOf = (error: z.ZodError) =>
  error.issues.map((issue) => `${issue.path.join('.') || 'value'}: ${issue.message}`).join('; ')

export const parseQuery = (input: unknown): AnalyticsQuery => {
  const parsed = querySchema.safeParse(input)
  if (!parsed.success) throw new Error(`Invalid analytics query. ${messageOf(parsed.error)}`)
  return parsed.data
}

export const parseRule = (input: unknown): VerdictRule | null => {
  if (input === null || input === undefined) return null
  const parsed = ruleSchema.safeParse(withoutNulls(input as Record<string, unknown>))
  if (!parsed.success) throw new Error(`Invalid verdict rule. ${messageOf(parsed.error)}`)
  return parsed.data
}

export const storedQuery = (value: unknown): AnalyticsQuery => {
  const parsed = querySchema.safeParse(value)
  return parsed.success ? parsed.data : { metrics: [] }
}

export const storedRule = (value: unknown): VerdictRule | null => {
  const parsed = ruleSchema.safeParse(value)
  return parsed.success ? parsed.data : null
}

export const keyMetricSchema = z.object({
  aggregation: z.enum(['total', 'latest']),
  rangeDays: z.number().int().min(1).max(365),
})

export const storedKeyMetric = (value: { aggregation: string; rangeDays: number }) => {
  const parsed = keyMetricSchema.safeParse(value)
  return parsed.success ? parsed.data : { aggregation: 'total' as const, rangeDays: 28 }
}

export const parseIsoDate = (value: string, field: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value))) {
    throw new Error(`${field} must be a date in YYYY-MM-DD format`)
  }
  return value
}
