import { useQuery } from '@apollo/client/react'
import { Link as RouterLink, useParams } from 'react-router-dom'
import { Box, CircularProgress, LinearProgress, Link, Typography } from '@mui/material'
import ScienceOutlinedIcon from '@mui/icons-material/ScienceOutlined'
import { GET_ACTIVE_TESTS } from '../../../graphql/analytics'
import type { ActiveTest } from '../../../graphql/analyticsTypes'
import { EVIDENCE_PARAM, testCardsPath } from '../../../routing/paths'
import { tint, toneColor } from '../../../theme/tokens'
import { formatDate } from '../../Analytics/format'
import VerdictChip from '../../Evidence/VerdictChip'
import { VERDICT_TONE } from '../../Evidence/verdicts'
import ErrorAlert from 'domains/core/components/ErrorAlert'

type ActiveTestsWidgetProps = {
  canvasId: string
  refresh: boolean
}

const DAY_MS = 86_400_000

const daysLeft = (dueDate: string | null) => {
  if (!dueDate) return null
  const today = new Date()
  const due = new Date(`${dueDate}T00:00:00`)
  const midnight = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  return Math.round((due.getTime() - midnight.getTime()) / DAY_MS)
}

const dueText = (dueDate: string | null) => {
  const left = daysLeft(dueDate)
  if (dueDate === null || left === null) return 'No due date'
  if (left < 0) return `Due ${formatDate(dueDate)} · ${-left} days overdue`
  return `Due ${formatDate(dueDate)} · ${left} day${left === 1 ? '' : 's'} left`
}

const evidenceLink = (ideaId: string, testCardId: string) =>
  `${testCardsPath(ideaId)}?${new URLSearchParams({ [EVIDENCE_PARAM]: testCardId })}`

const ActiveTestsWidget = ({ canvasId, refresh }: ActiveTestsWidgetProps) => {
  const { ideaId = '' } = useParams<{ ideaId: string }>()
  const { data, loading, error } = useQuery<{ activeTests: ActiveTest[] }>(GET_ACTIVE_TESTS, {
    variables: { canvasId, refresh },
    fetchPolicy: refresh ? 'network-only' : 'cache-and-network',
  })

  if (loading && !data) {
    return (
      <Box sx={{ display: 'grid', placeItems: 'center', minHeight: 80 }}>
        <CircularProgress size={22} aria-label="Loading active tests" />
      </Box>
    )
  }
  if (error)
    return <ErrorAlert error={error} label="Couldn't load the active tests" action="load" />
  const tests = data?.activeTests ?? []
  if (tests.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        No test cards in Testing. Move a card to Testing to follow it here.
      </Typography>
    )
  }

  return (
    <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
      {tests.map((test) => (
        <Box
          component="li"
          key={test.testCard.id}
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: '32px 1fr',
              md: '32px minmax(0, 1.5fr) 190px minmax(0, 1.6fr)',
            },
            alignItems: 'center',
            columnGap: 1.5,
            rowGap: 0.75,
            py: 1.25,
            borderBottom: '1px solid',
            borderColor: 'divider',
            '&:last-of-type': { borderBottom: 0 },
          }}
        >
          <Box
            aria-hidden
            sx={{
              width: 30,
              height: 30,
              borderRadius: '8px',
              display: 'grid',
              placeItems: 'center',
              color: 'primary.main',
              bgcolor: tint.primary,
            }}
          >
            <ScienceOutlinedIcon sx={{ fontSize: 18 }} />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Link
              component={RouterLink}
              to={evidenceLink(ideaId, test.testCard.id)}
              underline="hover"
              color="text.primary"
              sx={{ fontWeight: 600, fontSize: '0.875rem' }}
            >
              {test.testCard.description}
            </Link>
            <Typography variant="caption" color="text.secondary" component="p">
              {dueText(test.testCard.dueDate)}
            </Typography>
          </Box>
          <Box sx={{ gridColumn: { xs: '2', md: 'auto' } }}>
            {test.evidenceCount === 0 ? (
              <Typography variant="caption" color="text.secondary">
                No evidence yet
              </Typography>
            ) : (
              <VerdictChip verdict={test.verdict} />
            )}
          </Box>
          <Box sx={{ minWidth: 0, gridColumn: { xs: '2', md: 'auto' } }}>
            <Typography
              variant="caption"
              color="text.secondary"
              component="p"
              sx={{ overflowWrap: 'anywhere' }}
            >
              {test.headline ??
                (test.evidenceCount === 0 ? 'Add evidence with the test tube on the card' : '')}
              {test.providers.length > 0 && ` · ${test.providers.join(', ')}`}
            </Typography>
            {test.progress !== null && (
              <LinearProgress
                variant="determinate"
                value={Math.round(test.progress * 100)}
                aria-label={`${test.testCard.description} progress`}
                sx={{
                  mt: 0.5,
                  height: 6,
                  borderRadius: 99,
                  bgcolor: tint.neutral,
                  '& .MuiLinearProgress-bar': {
                    borderRadius: 99,
                    bgcolor: test.verdict ? toneColor[VERDICT_TONE[test.verdict]] : 'primary.main',
                  },
                }}
              />
            )}
          </Box>
        </Box>
      ))}
    </Box>
  )
}

export default ActiveTestsWidget
