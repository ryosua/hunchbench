import { InputAdornment, MenuItem, TextField } from '@mui/material'
import type { FivePmQuestion } from '../../graphql/fivePm'
import {
  BILLING_PERIOD,
  PRICING_TYPE,
  calculatedArpa,
  formatDollars,
  isArpaCalculated,
  isInvalidDollars,
} from './pricing'

type Answers = Record<string, string>

type FivePmQuestionFieldProps = {
  question: FivePmQuestion
  answers: Answers
  onChange: (value: string) => void
}

const withCanvasNote = (question: FivePmQuestion) =>
  question.canvasSection
    ? `${question.hint} Adds to the canvas under ${question.canvasSection}.`
    : question.hint

const arpaNote = (answers: Answers) => {
  if (answers[PRICING_TYPE] === 'oneTime') {
    return 'Your one-time payment spread over 12 months.'
  }
  return answers[BILLING_PERIOD] === 'annual'
    ? 'Your yearly price spread over 12 months.'
    : 'Your monthly price.'
}

const dollarSlots = (suffix?: string) => ({
  input: {
    startAdornment: <InputAdornment position="start">$</InputAdornment>,
    endAdornment: suffix ? <InputAdornment position="end">{suffix}</InputAdornment> : undefined,
  },
  htmlInput: { inputMode: 'decimal' as const },
})

const FivePmQuestionField = ({ question, answers, onChange }: FivePmQuestionFieldProps) => {
  const value = answers[question.id] ?? ''
  const shared = { label: question.prompt, fullWidth: true, size: 'small' as const }
  const invalid = isInvalidDollars(question, answers)
  const dollarsHelper = invalid
    ? 'Enter a dollar amount, like 49 or 8.33.'
    : withCanvasNote(question)

  if (question.kind === 'select') {
    return (
      <TextField
        {...shared}
        select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        helperText={withCanvasNote(question)}
      >
        {(question.options ?? []).map((option) => (
          <MenuItem key={option.value} value={option.value}>
            {option.label}
          </MenuItem>
        ))}
      </TextField>
    )
  }

  if (question.kind === 'arpa' && isArpaCalculated(answers)) {
    const arpa = calculatedArpa(answers)
    return (
      <TextField
        {...shared}
        value={arpa === null ? '' : `${formatDollars(arpa)} per month`}
        placeholder="Enter a price to calculate it"
        helperText={`Calculated: ${arpaNote(answers)} ${withCanvasNote(question)}`}
        slotProps={{ input: { readOnly: true }, inputLabel: { shrink: true } }}
      />
    )
  }

  if (question.kind === 'dollars' || question.kind === 'arpa') {
    return (
      <TextField
        {...shared}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        error={invalid}
        helperText={dollarsHelper}
        slotProps={dollarSlots(question.kind === 'arpa' ? 'per month' : undefined)}
      />
    )
  }

  return (
    <TextField
      {...shared}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      helperText={withCanvasNote(question)}
      multiline
      minRows={2}
    />
  )
}

export default FivePmQuestionField
