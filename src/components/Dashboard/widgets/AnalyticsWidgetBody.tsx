import { useQuery } from '@apollo/client/react'
import { Box, CircularProgress } from '@mui/material'
import { GET_WIDGET_DATA } from '../../../graphql/analytics'
import type { DashboardWidget, WidgetData } from '../../../graphql/analyticsTypes'
import StatGroupWidget from './StatGroupWidget'
import TimeSeriesWidget from './TimeSeriesWidget'
import TopListWidget from './TopListWidget'
import ErrorAlert, { SourceErrorAlert } from 'domains/core/components/ErrorAlert'

type AnalyticsWidgetBodyProps = {
  widget: DashboardWidget
  rangeDays: number
  refresh: boolean
  dimensionLabel: string
  color?: string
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
  if (error) return <ErrorAlert error={error} label="Couldn't load this widget" action="load" />
  const widgetData = data?.widgetData
  if (!widgetData) return null
  if (widgetData.error) {
    return <SourceErrorAlert error={widgetData.error} />
  }
  if (widget.type === 'statGroup') return <StatGroupWidget data={widgetData} color={color} />
  if (widget.type === 'timeSeries') {
    return <TimeSeriesWidget data={widgetData} color={color} flagAnomalies={widget.flagAnomalies} />
  }
  return <TopListWidget data={widgetData} dimensionLabel={dimensionLabel} />
}

export default AnalyticsWidgetBody
