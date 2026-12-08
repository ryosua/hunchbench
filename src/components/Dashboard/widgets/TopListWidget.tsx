import { Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material'
import type { WidgetData } from '../../../graphql/analyticsTypes'
import { formatMetric } from '../../Analytics/format'

type TopListWidgetProps = {
  data: WidgetData
  dimensionLabel: string
}

const TopListWidget = ({ data, dimensionLabel }: TopListWidgetProps) => {
  if (data.rows.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        No rows in this period.
      </Typography>
    )
  }
  return (
    <Table size="small" aria-label={`Top ${dimensionLabel}`}>
      <TableHead>
        <TableRow>
          <TableCell>{dimensionLabel}</TableCell>
          {data.columns.map((column) => (
            <TableCell key={column.metric} align="right">
              {column.label}
            </TableCell>
          ))}
        </TableRow>
      </TableHead>
      <TableBody>
        {data.rows.map((row) => (
          <TableRow key={row.key}>
            <TableCell sx={{ maxWidth: 280, overflowWrap: 'anywhere' }}>
              {row.key || '(not set)'}
            </TableCell>
            {row.values.map((value, index) => (
              <TableCell
                key={data.columns[index]?.metric ?? index}
                align="right"
                sx={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {formatMetric(value, data.columns[index]?.format)}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

export default TopListWidget
