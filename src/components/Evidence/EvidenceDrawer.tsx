import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation, useQuery } from '@apollo/client/react'
import {
  Box,
  Button,
  CircularProgress,
  Drawer,
  IconButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Tab,
  Tabs,
  Typography,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import CloseIcon from '@mui/icons-material/Close'
import InsightsOutlinedIcon from '@mui/icons-material/InsightsOutlined'
import MicNoneOutlinedIcon from '@mui/icons-material/MicNoneOutlined'
import ScienceOutlinedIcon from '@mui/icons-material/ScienceOutlined'
import {
  DELETE_EVIDENCE,
  GET_ANALYTICS_CONNECTIONS,
  GET_ANALYTICS_PROVIDERS,
  GET_EVIDENCE,
  GET_EVIDENCE_SUMMARIES,
} from '../../graphql/analytics'
import type {
  AnalyticsConnection,
  AnalyticsProviderInfo,
  Evidence,
  EvidenceSummary,
} from '../../graphql/analyticsTypes'
import { UPDATE_TEST_CARD, getTestCardRefetchOptions } from '../../graphql/mutations'
import type { TestCard } from '../../graphql/types'
import { EVIDENCE_PARAM } from '../../routing/paths'
import { tint } from '../../theme/tokens'
import EvidenceDialog from './EvidenceDialog'
import EvidenceItem from './EvidenceItem'
import VerdictChip from './VerdictChip'
import { STATUS_LABEL, VERDICT_STATUS } from './verdicts'
import ErrorAlert from 'domains/core/components/ErrorAlert'

type EvidenceDrawerProps = {
  ideaId: string
  canvasId: string
  testCards: TestCard[]
  summaries: EvidenceSummary[]
  assumptionFilter?: string
}

type TabKey = 'all' | 'analytics'

const EvidencePanel = ({
  ideaId,
  canvasId,
  testCard,
  summary,
  assumptionFilter,
  onClose,
}: {
  ideaId: string
  canvasId: string
  testCard: TestCard
  summary?: EvidenceSummary
  assumptionFilter?: string
  onClose: () => void
}) => {
  const [tab, setTab] = useState<TabKey>('all')
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null)
  const [dialog, setDialog] = useState<{ evidence?: Evidence } | null>(null)
  const evidenceQuery = useQuery<{ evidence: Evidence[] }>(GET_EVIDENCE, {
    variables: { testCardId: testCard.id },
  })
  const connectionsQuery = useQuery<{ analyticsConnections: AnalyticsConnection[] }>(
    GET_ANALYTICS_CONNECTIONS,
    { variables: { ideaId } }
  )
  const providersQuery = useQuery<{ analyticsProviders: AnalyticsProviderInfo[] }>(
    GET_ANALYTICS_PROVIDERS
  )
  const [deleteEvidence, { error: deleteError }] = useMutation(DELETE_EVIDENCE, {
    refetchQueries: [
      { query: GET_EVIDENCE, variables: { testCardId: testCard.id } },
      { query: GET_EVIDENCE_SUMMARIES, variables: { canvasId } },
    ],
  })
  const [updateTestCard, { loading: moving, error: moveError }] = useMutation(UPDATE_TEST_CARD, {
    ...getTestCardRefetchOptions(assumptionFilter, canvasId),
    awaitRefetchQueries: true,
  })

  const evidence = evidenceQuery.data?.evidence ?? []
  const analytics = evidence.filter((item) => item.type === 'analytics')
  const shown = tab === 'analytics' ? analytics : evidence
  const connections = connectionsQuery.data?.analyticsConnections ?? []
  const providers = providersQuery.data?.analyticsProviders ?? []
  const suggestedStatus = summary?.verdict ? VERDICT_STATUS[summary.verdict] : null
  const showSuggestion = testCard.status === 'testing' && suggestedStatus !== null

  const handleMove = async () => {
    if (!suggestedStatus) return
    try {
      await updateTestCard({ variables: { id: testCard.id, input: { status: suggestedStatus } } })
    } catch {
      return
    }
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Box sx={{ px: 2.5, pt: 2, pb: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
          <Box
            aria-hidden
            sx={{
              width: 32,
              height: 32,
              borderRadius: '8px',
              display: 'grid',
              placeItems: 'center',
              color: 'primary.main',
              bgcolor: tint.primary,
              flexShrink: 0,
            }}
          >
            <ScienceOutlinedIcon sx={{ fontSize: 18 }} />
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="overline" color="text.secondary" sx={{ lineHeight: 1.3 }}>
              Evidence
            </Typography>
            <Typography
              variant="subtitle1"
              component="h2"
              sx={{ fontWeight: 650, overflowWrap: 'anywhere' }}
            >
              {testCard.description}
            </Typography>
          </Box>
          <IconButton size="small" onClick={onClose} aria-label="Close evidence">
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          <Box component="span" sx={{ fontWeight: 600, color: 'text.primary' }}>
            Success criteria:
          </Box>{' '}
          {testCard.successCriteria}
          {` · ${STATUS_LABEL[testCard.status as keyof typeof STATUS_LABEL] ?? testCard.status}`}
          {testCard.dueDate ? ` · due ${testCard.dueDate}` : ''}
        </Typography>
      </Box>

      <Box sx={{ flex: 1, overflowY: 'auto', px: 2.5, pb: 2 }}>
        <Tabs
          value={tab}
          onChange={(_, value: TabKey) => setTab(value)}
          aria-label="Evidence types"
          sx={{ mb: 2, borderBottom: '1px solid', borderColor: 'divider', mx: -2.5, px: 2.5 }}
        >
          <Tab value="all" label={`All (${evidence.length})`} />
          <Tab
            value="analytics"
            icon={<InsightsOutlinedIcon sx={{ fontSize: 17 }} />}
            iconPosition="start"
            label={`Analytics (${analytics.length})`}
            sx={{ minHeight: 48 }}
          />
          <Tab
            disabled
            icon={<MicNoneOutlinedIcon sx={{ fontSize: 17 }} />}
            iconPosition="start"
            label="Interviews · later"
            sx={{ minHeight: 48 }}
          />
        </Tabs>

        {evidenceQuery.loading && !evidenceQuery.data && (
          <Box sx={{ display: 'grid', placeItems: 'center', py: 4 }}>
            <CircularProgress size={22} aria-label="Loading evidence" />
          </Box>
        )}
        <ErrorAlert error={evidenceQuery.error} label="Couldn't load the evidence" action="load" />
        <ErrorAlert
          error={deleteError}
          label="Couldn't delete the evidence"
          action="delete"
          sx={{ mb: 1.5 }}
        />
        {evidenceQuery.data && shown.length === 0 && (
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            No evidence yet. Add an analytics metric to see how this test is going.
          </Typography>
        )}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mb: 2 }}>
          {shown.map((item) => (
            <EvidenceItem
              key={item.id}
              evidence={item}
              onEdit={() => setDialog({ evidence: item })}
              onDelete={() => deleteEvidence({ variables: { id: item.id } }).catch(() => undefined)}
            />
          ))}
        </Box>

        <Button
          variant="outlined"
          color="inherit"
          startIcon={<AddIcon />}
          onClick={(event) => setMenuAnchor(event.currentTarget)}
          aria-haspopup="menu"
        >
          Add evidence
        </Button>
        <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)}>
          <MenuItem
            onClick={() => {
              setMenuAnchor(null)
              setDialog({})
            }}
            disabled={connections.length === 0}
          >
            <ListItemIcon>
              <InsightsOutlinedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText
              primary="Analytics metric"
              secondary={
                connections.length === 0
                  ? 'Connect a data source on the Dashboard first'
                  : 'A number from a connected data source'
              }
            />
          </MenuItem>
          <MenuItem disabled>
            <ListItemIcon>
              <MicNoneOutlinedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText primary="Customer interview" secondary="Coming later" />
          </MenuItem>
        </Menu>
      </Box>

      {showSuggestion && summary?.verdict && suggestedStatus && (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.25,
            px: 2.5,
            py: 1.5,
            borderTop: '1px solid',
            borderColor: 'divider',
            bgcolor: tint.neutral,
          }}
        >
          <VerdictChip
            verdict={summary.verdict}
            label={`Suggested: ${STATUS_LABEL[suggestedStatus]}`}
          />
          <Typography variant="caption" color="text.secondary" sx={{ flex: 1 }}>
            Based on the evidence rules. You decide.
          </Typography>
          <Button
            variant="contained"
            size="small"
            endIcon={moving ? <CircularProgress size={12} color="inherit" /> : <ArrowForwardIcon />}
            onClick={handleMove}
            disabled={moving}
          >
            Move to {STATUS_LABEL[suggestedStatus]}
          </Button>
        </Box>
      )}
      <ErrorAlert
        error={moveError}
        label="Couldn't update the test card"
        action="save"
        sx={{ mx: 2.5, mb: 1.5 }}
      />

      <EvidenceDialog
        open={dialog !== null}
        onClose={() => setDialog(null)}
        canvasId={canvasId}
        testCard={testCard}
        connections={connections}
        providers={providers}
        evidence={dialog?.evidence}
      />
    </Box>
  )
}

const EvidenceDrawer = ({
  ideaId,
  canvasId,
  testCards,
  summaries,
  assumptionFilter,
}: EvidenceDrawerProps) => {
  const [searchParams, setSearchParams] = useSearchParams()
  const testCardId = searchParams.get(EVIDENCE_PARAM)
  const testCard = testCards.find((card) => card.id === testCardId)

  const handleClose = () =>
    setSearchParams(
      (params) => {
        const next = new URLSearchParams(params)
        next.delete(EVIDENCE_PARAM)
        return next
      },
      { replace: true }
    )

  return (
    <Drawer
      anchor="right"
      open={Boolean(testCard)}
      onClose={handleClose}
      slotProps={{ paper: { sx: { width: { xs: '100%', sm: 540 } } } }}
    >
      {testCard && (
        <EvidencePanel
          key={testCard.id}
          ideaId={ideaId}
          canvasId={canvasId}
          testCard={testCard}
          summary={summaries.find((summary) => summary.testCardId === testCard.id)}
          assumptionFilter={assumptionFilter}
          onClose={handleClose}
        />
      )}
    </Drawer>
  )
}

export default EvidenceDrawer
