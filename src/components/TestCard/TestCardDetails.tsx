import { Box, Typography } from '@mui/material'
import type { TestCard as TestCardType } from '../../graphql/types'
import { fieldLabelSx } from '../../theme/tokens'

type TestCardDetailsProps = {
  testCard: TestCardType
  isCollapsed?: boolean
}

type DetailProps = {
  label: string
  value: string
  clamp?: boolean
}

const clampSx = {
  display: '-webkit-box',
  WebkitBoxOrient: 'vertical',
  WebkitLineClamp: 4,
  overflow: 'hidden',
}

const Detail = ({ label, value, clamp = false }: DetailProps) => (
  <Box>
    <Typography component="span" sx={fieldLabelSx}>
      {label}
    </Typography>
    <Typography variant="body2" sx={clamp ? clampSx : undefined}>
      {value}
    </Typography>
  </Box>
)

const TestCardDetails = ({ testCard, isCollapsed = false }: TestCardDetailsProps) => {
  if (isCollapsed) {
    return (
      <Box sx={{ overflowWrap: 'anywhere' }}>
        <Detail label="Hypothesis" value={testCard.hypothesis} clamp />
      </Box>
    )
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, overflowWrap: 'anywhere' }}>
      <Detail label="Hypothesis" value={testCard.hypothesis} />
      <Detail label="Method" value={testCard.method} />
      <Detail label="Measurement Criteria" value={testCard.criteria} />
      <Detail label="Success Criteria" value={testCard.successCriteria} />
      <Detail label="Target Audience" value={testCard.targetAudience || '-'} />
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
        <Detail
          label="Due Date"
          value={
            testCard.dueDate ? new Date(testCard.dueDate + 'T00:00:00').toLocaleDateString() : '-'
          }
        />
        <Detail label="Est. Cost" value={testCard.cost ? `$${testCard.cost}` : '-'} />
      </Box>
    </Box>
  )
}

export default TestCardDetails
