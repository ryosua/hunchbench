import { Box, Tab, Tabs } from '@mui/material'
import FivePmFramework from './FivePmFramework'

type TwoHourValidationProps = {
  ideaId: string
  canvasId: string
}

const TwoHourValidation = ({ ideaId, canvasId }: TwoHourValidationProps) => (
  <Box sx={{ width: '100%', maxWidth: 960 }}>
    <Tabs value={0} aria-label="two-hour validation steps" sx={{ mb: 2.5, display: 'inline-flex' }}>
      <Tab label="1. 5 PM Framework" />
      <Tab label="2. Keyword Planning (coming soon)" disabled />
    </Tabs>
    <FivePmFramework ideaId={ideaId} canvasId={canvasId} />
  </Box>
)

export default TwoHourValidation
