import {
  TextField,
  Box,
  FormControl,
  Select,
  MenuItem,
  InputLabel,
  CircularProgress,
  ListSubheader,
  SelectChangeEvent,
} from '@mui/material'
import type { CanvasSection } from 'graphql/types'

export type TestCardFormData = {
  description: string
  dueDate: string
  hypothesis: string
  method: string
  criteria: string
  successCriteria: string
  targetAudience: string
  cost: string
  assumptionId: string
}

export type TestCardFormProps = {
  formData: TestCardFormData
  onFormChange: (fieldName: keyof TestCardFormData, value: string) => void
  assumptionSections: CanvasSection[]
  loadingAssumptions: boolean
  isSubmitting: boolean
}

const TestCardForm = ({
  formData,
  onFormChange,
  assumptionSections,
  loadingAssumptions,
  isSubmitting,
}: TestCardFormProps) => {
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    onFormChange(name as keyof TestCardFormData, value)
  }

  const handleSelectChange = (e: SelectChangeEvent<string>) => {
    const { name, value } = e.target
    if (name) {
      onFormChange(name as keyof TestCardFormData, value)
    } else {
      onFormChange('assumptionId', value)
    }
  }

  const sectionsWithAssumptions = assumptionSections.filter(
    (section) => section.assumptions.length > 0
  )
  const hasAssumptions = sectionsWithAssumptions.length > 0
  const groupedAssumptionItems = sectionsWithAssumptions.flatMap((section) => [
    <ListSubheader key={`${section.id}-subheader`}>{section.name}</ListSubheader>,
    ...section.assumptions.map((assumption) => (
      <MenuItem key={assumption.id} value={assumption.id}>
        {assumption.description}
      </MenuItem>
    )),
  ])

  return (
    <Box
      component="form"
      noValidate
      autoComplete="off"
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
        gap: 2,
        pt: 1,
        '& > .full-width': { gridColumn: '1 / -1' },
      }}
    >
      <TextField
        autoFocus
        required
        id="description"
        className="full-width"
        name="description"
        label="Test Card Name / Description"
        value={formData.description}
        onChange={handleInputChange}
        disabled={isSubmitting}
      />
      <TextField
        required
        id="hypothesis"
        className="full-width"
        name="hypothesis"
        label="Hypothesis"
        multiline
        rows={2}
        value={formData.hypothesis}
        onChange={handleInputChange}
        disabled={isSubmitting}
      />
      <TextField
        required
        id="method"
        className="full-width"
        name="method"
        label="Method"
        value={formData.method}
        onChange={handleInputChange}
        disabled={isSubmitting}
      />
      <TextField
        required
        id="criteria"
        name="criteria"
        label="Measurement Criteria"
        multiline
        rows={2}
        value={formData.criteria}
        onChange={handleInputChange}
        disabled={isSubmitting}
      />
      <TextField
        required
        id="successCriteria"
        name="successCriteria"
        label="Success Criteria"
        multiline
        rows={2}
        value={formData.successCriteria}
        onChange={handleInputChange}
        disabled={isSubmitting}
      />
      <TextField
        id="targetAudience"
        className="full-width"
        name="targetAudience"
        label="Target Audience"
        value={formData.targetAudience}
        onChange={handleInputChange}
        disabled={isSubmitting}
      />
      <TextField
        id="dueDate"
        name="dueDate"
        label="Due Date"
        type="date"
        value={formData.dueDate}
        onChange={handleInputChange}
        disabled={isSubmitting}
        slotProps={{ inputLabel: { shrink: true } }}
      />
      <TextField
        id="cost"
        name="cost"
        label="Estimated Cost ($)"
        type="number"
        value={formData.cost}
        onChange={handleInputChange}
        disabled={isSubmitting}
      />
      <FormControl
        className="full-width"
        fullWidth
        required
        disabled={isSubmitting || loadingAssumptions}
      >
        <InputLabel id="assumption-select-label">Link to Assumption</InputLabel>
        <Select
          labelId="assumption-select-label"
          id="assumptionId"
          name="assumptionId"
          value={formData.assumptionId}
          label="Link to Assumption"
          onChange={handleSelectChange}
        >
          {loadingAssumptions && (
            <MenuItem disabled value="">
              <CircularProgress size={20} sx={{ mr: 1 }} /> Loading...
            </MenuItem>
          )}
          {!loadingAssumptions && !hasAssumptions && (
            <MenuItem disabled value="">
              No assumptions found
            </MenuItem>
          )}
          {!loadingAssumptions && hasAssumptions && groupedAssumptionItems}
        </Select>
      </FormControl>
    </Box>
  )
}

export default TestCardForm
