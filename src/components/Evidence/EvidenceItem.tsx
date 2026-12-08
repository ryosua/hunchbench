import { useState } from 'react'
import { useQuery } from '@apollo/client/react'
import {
  Alert,
  Box,
  CircularProgress,
  IconButton,
  Link,
  Menu,
  MenuItem,
  Typography,
} from '@mui/material'
import MoreHorizIcon from '@mui/icons-material/MoreHoriz'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import { GET_EVIDENCE_RESULT } from '../../graphql/analytics'
import type { Evidence, EvidenceResult } from '../../graphql/analyticsTypes'
import { tint } from '../../theme/tokens'
import { describeRule, formatRange } from '../Analytics/format'
import MetricChart from '../Analytics/MetricChart'
import ProviderMark from '../Analytics/ProviderMark'
import { providerColor } from '../Analytics/providerMarks'
import VerdictChip from './VerdictChip'

type EvidenceItemProps = {
  evidence: Evidence
  onEdit: () => void
  onDelete: () => void
}

const cumulative = (daily: { date: string; value: number }[], total: number | null) => {
  let running = 0
  const sums = daily.map((point) => ({ date: point.date, value: (running += point.value) }))
  const last = sums[sums.length - 1]
  if (!last || total === null || Math.abs(last.value - total) < 0.5) return sums
  return daily.map((point) => ({ date: point.date, value: point.value }))
}

const EvidenceItem = ({ evidence, onEdit, onDelete }: EvidenceItemProps) => {
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null)
  const analytics = evidence.analytics
  const { data, loading, error } = useQuery<{ evidenceResult: EvidenceResult }>(
    GET_EVIDENCE_RESULT,
    {
      variables: { evidenceId: evidence.id },
      skip: !analytics,
    }
  )
  const result = data?.evidenceResult
  const showsTarget =
    analytics?.rule?.kind === 'targetByDueDate' || analytics?.rule?.kind === 'atLeast'
  const comparesKeys =
    analytics?.rule?.kind === 'shareOf' ||
    analytics?.rule?.kind === 'topRank' ||
    analytics?.rule?.kind === 'beats'
  const chartData =
    result && !comparesKeys
      ? showsTarget
        ? cumulative(result.daily, result.total)
        : result.daily
      : []

  return (
    <Box
      component="article"
      aria-label={evidence.title}
      sx={{ border: '1px solid', borderColor: 'divider', borderRadius: '12px', p: 1.75 }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.25 }}>
        <Typography
          variant="subtitle2"
          component="h4"
          sx={{ minWidth: 0, overflowWrap: 'anywhere' }}
        >
          {evidence.title}
        </Typography>
        {analytics && (
          <Box
            component="span"
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 0.5,
              px: 0.875,
              py: 0.125,
              borderRadius: 99,
              bgcolor: tint.neutral,
              fontSize: '0.6875rem',
              fontWeight: 600,
              color: 'text.secondary',
              whiteSpace: 'nowrap',
            }}
          >
            <ProviderMark provider={analytics.connection.provider} size={13} />
            {analytics.connection.providerLabel}
          </Box>
        )}
        <Box sx={{ flexGrow: 1 }} />
        {analytics?.externalUrl && (
          <Link
            href={analytics.externalUrl}
            target="_blank"
            rel="noreferrer"
            variant="caption"
            sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.25, fontWeight: 600 }}
          >
            Open report <OpenInNewIcon sx={{ fontSize: 13 }} />
          </Link>
        )}
        <IconButton
          aria-label={`Actions for ${evidence.title}`}
          size="small"
          onClick={(event) => setMenuAnchor(event.currentTarget)}
        >
          <MoreHorizIcon fontSize="small" />
        </IconButton>
        <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)}>
          <MenuItem
            onClick={() => {
              setMenuAnchor(null)
              onEdit()
            }}
          >
            Edit
          </MenuItem>
          <MenuItem
            onClick={() => {
              setMenuAnchor(null)
              onDelete()
            }}
            sx={{ color: 'error.main' }}
          >
            Remove
          </MenuItem>
        </Menu>
      </Box>

      {loading && !result && (
        <Box sx={{ display: 'grid', placeItems: 'center', minHeight: 80 }}>
          <CircularProgress size={20} aria-label={`Loading ${evidence.title}`} />
        </Box>
      )}
      {error && <Alert severity="error">{error.message}</Alert>}
      {result && (
        <>
          <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 1.25 }}>
            {!result.error && <VerdictChip verdict={result.verdict} />}
            <Typography variant="body2" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
              {result.headline}
            </Typography>
          </Box>
          {result.error && (
            <Alert
              severity={result.error.kind === 'notConfigured' ? 'info' : 'error'}
              sx={{ mb: 1.25 }}
            >
              {result.error.message}
            </Alert>
          )}
          {result.stats.length > 0 && (
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(96px, 1fr))',
                gap: 1,
                mb: 1,
              }}
            >
              {result.stats.map((stat) => (
                <Box
                  key={stat.label}
                  sx={{
                    border: '1px solid',
                    borderColor: 'divider',
                    borderRadius: '8px',
                    px: 1.25,
                    py: 0.75,
                    minWidth: 0,
                  }}
                >
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    component="p"
                    noWrap
                    title={stat.label}
                  >
                    {stat.label}
                  </Typography>
                  <Typography sx={{ fontWeight: 700, fontSize: '1.0625rem' }}>
                    {stat.value}
                  </Typography>
                </Box>
              ))}
            </Box>
          )}
          {chartData.length > 1 && analytics && (
            <MetricChart
              data={chartData}
              label={evidence.title}
              format={result.format}
              color={providerColor(analytics.connection.provider)}
              height={120}
              target={showsTarget ? result.target : null}
              projection={
                analytics.rule?.kind === 'targetByDueDate' &&
                result.projection !== null &&
                result.dataEnd < result.window.endDate
                  ? { date: result.window.endDate, value: result.projection }
                  : null
              }
            />
          )}
          <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 0.75 }}>
            {analytics
              ? `Rule: ${describeRule(analytics.rule)} · ${formatRange(result.window)}`
              : ''}
          </Typography>
        </>
      )}
    </Box>
  )
}

export default EvidenceItem
