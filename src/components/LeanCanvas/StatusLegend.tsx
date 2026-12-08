import { Box, Typography } from '@mui/material'
import { toneColor } from 'theme/tokens'
import { assumptionStatuses } from './assumptionStatus'

const StatusLegend = () => (
  <Box
    component="ul"
    aria-label="Assumption status legend"
    sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2, rowGap: 0.5, m: 0, p: 0 }}
  >
    {Object.values(assumptionStatuses).map(({ label, tone }) => (
      <Box
        component="li"
        key={label}
        sx={{ display: 'flex', alignItems: 'center', gap: 0.75, listStyle: 'none' }}
      >
        <Box
          aria-hidden
          sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: toneColor[tone] }}
        />
        <Typography variant="caption" color="text.secondary">
          {label}
        </Typography>
      </Box>
    ))}
  </Box>
)

export default StatusLegend
