import { useQuery } from '@apollo/client/react'
import { Alert, Box, CircularProgress } from '@mui/material'
import { GET_WIDGET_DATA } from '../../../graphql/analytics'
import type { DashboardWidget, WidgetData } from '../../../graphql/analyticsTypes'
import StatGroupWidget from './StatGroupWidget'
import TimeSeriesWidget from './TimeSeriesWidget'
import TopListWidget from './TopListWidget'

type AnalyticsWidgetBodyProps = {
  widget: DashboardWidget
  rangeDays: number
  refresh: boolean
  dimensionLabel: string
  color?: string
}

const SOURCE_ERROR_TITLE: Record<string, string> = {
  credentials: 'Access problem',
  notConfigured: 'Not set up',
  other: 'The data source did not load',
}

const AnalyticsWidgetBody = ({
  widget,
  rangeDays,
  refresh,
  dimensionLabel,
  color,
}: AnalyticsWidgetBodyProps) => {
  const { data, loading, error } = useQuery<{ widgetData: WidgetData }>(GET_WIDGET_DATA, {
    variables: { widgetId: widget.id, rangeDays, refresh },
    fetchPolicy: refresh ? 'network-only' : 'cache-first',
  })

  if (loading && !data) {
    return (
      <Box sx={{ display: 'grid', placeItems: 'center', minHeight: 120 }}>
        <CircularProgress size={22} aria-label={`Loading ${widget.title}`} />
      </Box>
    )
  }
  if (error) return <Alert severity="error">{error.message}</Alert>
  const widgetData = data?.widgetData
  if (!widgetData) return null
  if (widgetData.error) {
    return (
      <Alert severity={widgetData.error.kind === 'notConfigured' ? 'info' : 'error'}>
        <strong>{SOURCE_ERROR_TITLE[widgetData.error.kind] ?? SOURCE_ERROR_TITLE.other}.</strong>{' '}
        {widgetData.error.message}
      </Alert>
    )
  }
  if (widget.type === 'statGroup') return <StatGroupWidget data={widgetData} color={color} />
  if (widget.type === 'timeSeries') {
    return <TimeSeriesWidget data={widgetData} color={color} flagAnomalies={widget.flagAnomalies} />
  }
  return <TopListWidget data={widgetData} dimensionLabel={dimensionLabel} />
}

export default AnalyticsWidgetBody
