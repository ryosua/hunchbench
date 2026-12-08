import { useId, useState } from 'react'
import {
  Button,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import { formatSources, parseSources } from './factSources'

export type FactValues = {
  text: string
  supports: boolean
  sources: string[]
}

type FactFormProps = {
  initialValues?: FactValues
  submitLabel: string
  submitting: boolean
  onSubmit: (values: FactValues) => Promise<void> | void
  onCancel?: () => void
}

const emptyValues: FactValues = { text: '', supports: true, sources: [] }

const FactForm = ({
  initialValues = emptyValues,
  submitLabel,
  submitting,
  onSubmit,
  onCancel,
}: FactFormProps) => {
  const stanceLabelId = useId()
  const [text, setText] = useState(initialValues.text)
  const [supports, setSupports] = useState(initialValues.supports)
  const [sources, setSources] = useState(formatSources(initialValues.sources))

  const canSubmit = text.trim().length > 0 && !submitting

  const reset = () => {
    setText(emptyValues.text)
    setSupports(emptyValues.supports)
    setSources('')
  }

  const handleSubmit = async () => {
    if (!canSubmit) {
      return
    }
    await onSubmit({ text: text.trim(), supports, sources: parseSources(sources) })
    reset()
  }

  return (
    <Stack spacing={1.25}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <Typography id={stanceLabelId} variant="body2" color="text.secondary">
          This fact
        </Typography>
        <ToggleButtonGroup
          aria-labelledby={stanceLabelId}
          exclusive
          size="small"
          value={supports ? 'supports' : 'contradicts'}
          onChange={(_, value: string | null) => value && setSupports(value === 'supports')}
        >
          <ToggleButton value="supports" color="success" sx={{ px: 1.5, py: 0.25 }}>
            Supports
          </ToggleButton>
          <ToggleButton value="contradicts" color="error" sx={{ px: 1.5, py: 0.25 }}>
            Contradicts
          </ToggleButton>
        </ToggleButtonGroup>
        <Typography variant="body2" color="text.secondary">
          the assumption
        </Typography>
      </Stack>
      <TextField
        label="Fact"
        value={text}
        onChange={(event) => setText(event.target.value)}
        multiline
        minRows={2}
        fullWidth
        size="small"
      />
      <TextField
        label="Sources"
        helperText="One link per line"
        value={sources}
        onChange={(event) => setSources(event.target.value)}
        multiline
        minRows={2}
        fullWidth
        size="small"
      />
      <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
        {onCancel && (
          <Button size="small" color="inherit" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
        )}
        <Button size="small" variant="contained" onClick={handleSubmit} disabled={!canSubmit}>
          {submitLabel}
        </Button>
      </Stack>
    </Stack>
  )
}

export default FactForm
