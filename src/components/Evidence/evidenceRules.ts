import type { VerdictRule } from '../../graphql/analyticsTypes'

export type RuleKind = VerdictRule['kind'] | 'none'

export type RuleFields = {
  kind: RuleKind
  target: string
  minDays: string
  value: string
  minSample: string
  keys: string
  atLeast: string
  key: string
  withinTop: string
  otherKey: string
  minCompleteWeeks: string
  match: 'exact' | 'contains'
}

const number = (value: string) => (value.trim() === '' ? NaN : Number(value))

export const ruleFrom = (fields: RuleFields): VerdictRule | null | 'invalid' => {
  const valid = (...values: number[]) =>
    values.every((value) => Number.isFinite(value) && value >= 0)
  switch (fields.kind) {
    case 'none':
      return null
    case 'targetByDueDate': {
      const rule = {
        kind: fields.kind,
        target: number(fields.target),
        minDays: number(fields.minDays),
      }
      return valid(rule.target, rule.minDays) ? rule : 'invalid'
    }
    case 'atLeast':
    case 'atMost': {
      const value = number(fields.value)
      const minSample = number(fields.minSample)
      if (!valid(value)) return 'invalid'
      return { kind: fields.kind, value, ...(Number.isFinite(minSample) ? { minSample } : {}) }
    }
    case 'shareOf': {
      const keys = fields.keys
        .split(',')
        .map((key) => key.trim())
        .filter(Boolean)
      const rule = {
        kind: fields.kind,
        keys,
        atLeast: number(fields.atLeast) / 100,
        minSample: number(fields.minSample),
        match: fields.match,
      }
      return keys.length && valid(rule.atLeast, rule.minSample) && rule.atLeast <= 1
        ? rule
        : 'invalid'
    }
    case 'topRank': {
      const rule = {
        kind: fields.kind,
        key: fields.key.trim(),
        withinTop: number(fields.withinTop),
        minDays: number(fields.minDays),
        match: fields.match,
      }
      return rule.key && valid(rule.withinTop, rule.minDays) && rule.withinTop >= 1
        ? rule
        : 'invalid'
    }
    case 'beats': {
      const rule = {
        kind: fields.kind,
        key: fields.key.trim(),
        otherKey: fields.otherKey.trim(),
        minCompleteWeeks: number(fields.minCompleteWeeks),
        match: fields.match,
      }
      return rule.key && rule.otherKey && valid(rule.minCompleteWeeks) ? rule : 'invalid'
    }
  }
}
