import type { TestCardStatus } from '../../types'
import type { Tone } from '../../theme/tokens'

type BoardColumn = {
  status: TestCardStatus
  label: string
  tone: Tone
}

export const COLUMNS: BoardColumn[] = [
  { status: 'defined', label: 'Defined', tone: 'neutral' },
  { status: 'testing', label: 'Testing', tone: 'info' },
  { status: 'validated', label: 'Validated', tone: 'success' },
  { status: 'inconclusive', label: 'Inconclusive', tone: 'warning' },
  { status: 'invalidated', label: 'Invalidated', tone: 'error' },
]

export const isColumnStatus = (id: unknown): id is TestCardStatus =>
  COLUMNS.some((column) => column.status === id)
