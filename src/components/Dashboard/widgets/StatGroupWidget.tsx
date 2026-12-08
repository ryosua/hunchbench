import { Box } from '@mui/material'
import type { WidgetData } from '../../../graphql/analyticsTypes'
import StatTile from './StatTile'

type StatGroupWidgetProps = {
  data: WidgetData
  color?: string
}

const StatGroupWidget = ({ data, color }: StatGroupWidgetProps) => (
  <Box
    sx={{
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
      gap: 1.25,
    }}
  >
    {data.series.map((series) => (
      <StatTile key={series.metric} series={series} color={color} />
    ))}
  </Box>
)

export default StatGroupWidget
