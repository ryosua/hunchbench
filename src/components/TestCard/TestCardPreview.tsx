import DragIndicatorIcon from '@mui/icons-material/DragIndicator'
import { Box, Paper, Typography } from '@mui/material'
import type { TestCard as TestCardType } from 'graphql/types'
import { surface } from '../../theme/tokens'
import TestCardDetails from './TestCardDetails'

type TestCardPreviewProps = {
  testCard: TestCardType
}

const TestCardPreview = ({ testCard }: TestCardPreviewProps) => (
  <Paper
    variant="outlined"
    sx={{
      display: 'flex',
      alignItems: 'flex-start',
      gap: 0.25,
      py: 1.25,
      pl: 0.5,
      pr: 1.25,
      borderRadius: '10px',
      borderColor: 'primary.main',
      boxShadow: surface.overlayShadow,
      cursor: 'grabbing',
    }}
  >
    <DragIndicatorIcon
      aria-hidden
      sx={{ fontSize: 18, m: 0.25, mt: 0.375, flexShrink: 0, color: 'text.secondary' }}
    />
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography
        variant="subtitle2"
        component="p"
        sx={{ lineHeight: 1.35, pt: 0.375, mb: 1, overflowWrap: 'anywhere' }}
      >
        {testCard.description}
      </Typography>
      <TestCardDetails testCard={testCard} isCollapsed />
    </Box>
  </Paper>
)

export default TestCardPreview
