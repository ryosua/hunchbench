import { useState } from 'react'
import { useLazyQuery, useMutation } from '@apollo/client/react'
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material'
import Dialog from '../../domains/core/components/Dialog'
import {
  CREATE_ANALYTICS_EVIDENCE,
  GET_EVIDENCE,
  GET_EVIDENCE_SUMMARIES,
  PREVIEW_ANALYTICS_EVIDENCE,
  UPDATE_ANALYTICS_EVIDENCE,
} from '../../graphql/analytics'
import type {
  AnalyticsConnection,
  AnalyticsEvidenceInput,
  AnalyticsProviderInfo,
  Evidence,
  EvidenceResult,
  VerdictRule,
} from '../../graphql/analyticsTypes'
import QueryFields from '../Analytics/QueryFields'
import {
  cleanFilters,
  providerOf,
  toQueryFilterInput,
  type QueryValue,
} from '../Analytics/queryHelpers'
import VerdictChip from './VerdictChip'
import { ruleFrom, type RuleFields, type RuleKind } from './evidenceRules'
import ErrorAlert from 'domains/core/components/ErrorAlert'
import { sourceErrorMessage } from 'domains/core/errors/sourceErrorMessage'

type EvidenceDialogProps = {
  open: boolean
  onClose: () => void
  canvasId: string
  testCard: { id: string; description: string; dueDate: string | null }
  connections: AnalyticsConnection[]
  providers: AnalyticsProviderInfo[]
  evidence?: Evidence
}

const RULES: { value: RuleKind; label: string; help: string }[] = [
  { value: 'none', label: 'No rule (context only)', help: 'Shows the number without a verdict.' },
  {
    value: 'targetByDueDate',
    label: 'Reach a target by the end date',
    help: 'Projects the total at the end date from the pace so far.',
  },
  { value: 'atLeast', label: 'At least', help: 'Validates once the total reaches the value.' },
  { value: 'atMost', label: 'At most', help: 'Invalidates once the total goes over the value.' },
  {
    value: 'shareOf',
    label: 'Share of rows',
    help: 'Share of the breakdown made up by some keys, e.g. survey answers.',
  },
  {
    value: 'topRank',
    label: 'Ranks in the top N',
    help: 'A key ranks in the top rows, e.g. a traffic source.',
  },
  {
    value: 'beats',
    label: 'Beats another key in a week',
    help: 'A key is at least another key in any complete Monday-to-Sunday week.',
  },
]

const text = (value: number | null | undefined, fallback = '') =>
  value === null || value === undefined ? fallback : String(value)

const initialRule = (rule: VerdictRule | null | undefined): RuleFields => ({
  kind: rule?.kind ?? 'targetByDueDate',
  target: text(rule?.target),
  minDays: text(rule?.minDays, '7'),
  value: text(rule?.value),
  minSample: text(rule?.minSample, rule?.kind === 'shareOf' ? '30' : ''),
  keys: (rule?.keys ?? []).join(', '),
  atLeast:
    rule?.atLeast !== null && rule?.atLeast !== undefined
      ? String(Math.round(rule.atLeast * 100))
      : '40',
  key: rule?.key ?? '',
  withinTop: text(rule?.withinTop, '3'),
  otherKey: rule?.otherKey ?? '',
  minCompleteWeeks: text(rule?.minCompleteWeeks, '1'),
  match: rule?.match ?? 'exact',
})

const today = () => new Date().toISOString().slice(0, 10)

const needsDimension = (kind: RuleKind) =>
  kind === 'shareOf' || kind === 'topRank' || kind === 'beats'

const EvidenceForm = ({
  onClose,
  canvasId,
  testCard,
  connections,
  providers,
  evidence,
}: Omit<EvidenceDialogProps, 'open'>) => {
  const analytics = evidence?.analytics
  const [title, setTitle] = useState(evidence?.title ?? '')
  const [query, setQuery] = useState<QueryValue>({
    connectionId: analytics?.connectionId ?? connections[0]?.id ?? '',
    metrics: analytics?.query.metrics ?? [],
    dimension: analytics?.query.dimension ?? '',
    filters: (analytics?.query.filters ?? []).map(toQueryFilterInput),
  })
  const [startDate, setStartDate] = useState(analytics?.startDate ?? today())
  const [endDate, setEndDate] = useState(analytics?.endDate ?? '')
  const [externalUrl, setExternalUrl] = useState(analytics?.externalUrl ?? '')
  const [rule, setRule] = useState<RuleFields>(() =>
    evidence ? initialRule(analytics?.rule ?? null) : initialRule(undefined)
  )
  const [ruleKind, setRuleKind] = useState<RuleKind>(
    evidence && !analytics?.rule ? 'none' : rule.kind
  )
  const refetch = {
    refetchQueries: [
      { query: GET_EVIDENCE, variables: { testCardId: testCard.id } },
      { query: GET_EVIDENCE_SUMMARIES, variables: { canvasId } },
    ],
    awaitRefetchQueries: true,
  }
  const [createEvidence, { loading: creating, error: createError }] = useMutation(
    CREATE_ANALYTICS_EVIDENCE,
    refetch
  )
  const [updateEvidence, { loading: updating, error: updateError }] = useMutation(
    UPDATE_ANALYTICS_EVIDENCE,
    refetch
  )
  const [preview, previewState] = useLazyQuery<{ previewAnalyticsEvidence: EvidenceResult }>(
    PREVIEW_ANALYTICS_EVIDENCE,
    { fetchPolicy: 'network-only' }
  )

  const provider = providerOf(connections, providers, query.connectionId)
  const metricLabel =
    provider?.metrics.find((option) => option.value === query.metrics[0])?.label ??
    query.metrics[0] ??
    ''
  const parsedRule = ruleFrom({ ...rule, kind: ruleKind })
  const missingDimension = needsDimension(ruleKind) && !query.dimension.trim()
  const invalid =
    !query.connectionId ||
    query.metrics.length === 0 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(startDate) ||
    (endDate !== '' && endDate < startDate) ||
    parsedRule === 'invalid' ||
    missingDimension ||
    (ruleKind === 'targetByDueDate' && !endDate && !testCard.dueDate)

  const input = (): AnalyticsEvidenceInput => ({
    title: title.trim() || metricLabel,
    connectionId: query.connectionId,
    query: {
      metrics: query.metrics.slice(0, 1),
      dimension: query.dimension.trim() || null,
      filters: cleanFilters(query.filters),
      limit: null,
    },
    startDate,
    endDate: endDate || null,
    rule: parsedRule === 'invalid' ? null : parsedRule,
    externalUrl: externalUrl.trim() || null,
  })

  const handleSave = async () => {
    try {
      if (evidence) {
        await updateEvidence({ variables: { id: evidence.id, input: input() } })
      } else {
        await createEvidence({ variables: { testCardId: testCard.id, input: input() } })
      }
      onClose()
    } catch {
      return
    }
  }

  const setField = (field: keyof RuleFields) => (event: { target: { value: string } }) =>
    setRule({ ...rule, [field]: event.target.value })
  const field = (
    name: keyof RuleFields,
    label: string,
    props: { helperText?: string; type?: string } = {}
  ) => (
    <TextField
      label={label}
      value={rule[name]}
      onChange={setField(name)}
      type={props.type ?? 'number'}
      helperText={props.helperText}
      sx={{ flex: 1 }}
    />
  )
  const matchField = (
    <TextField
      select
      label="Key match"
      value={rule.match}
      onChange={(event) => setRule({ ...rule, match: event.target.value as RuleFields['match'] })}
      helperText="Contains groups keys like reddit and reddit.com"
      sx={{ flex: 1 }}
    >
      <MenuItem value="exact">Exact</MenuItem>
      <MenuItem value="contains">Contains</MenuItem>
    </TextField>
  )
  const previewResult = previewState.data?.previewAnalyticsEvidence
  const saveError = createError ?? updateError

  return (
    <Dialog
      open
      onClose={onClose}
      title={evidence ? 'Edit analytics evidence' : 'Add analytics evidence'}
      confirmText={evidence ? 'Save' : 'Add evidence'}
      onConfirm={handleSave}
      confirmDisabled={invalid}
      loading={creating || updating}
      maxWidth="md"
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 0.5 }}>
        <Typography variant="body2" color="text.secondary">
          For “{testCard.description}”
          {testCard.dueDate ? ` · due ${testCard.dueDate}` : ' · no due date'}
        </Typography>
        <QueryFields
          connections={connections}
          providers={providers}
          value={query}
          onChange={setQuery}
          dimensionRequired={needsDimension(ruleKind)}
        />
        <Box sx={{ display: 'flex', gap: 2 }}>
          <TextField
            label="From"
            type="date"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
            sx={{ flex: 1 }}
          />
          <TextField
            label="To"
            type="date"
            value={endDate}
            onChange={(event) => setEndDate(event.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
            helperText={
              endDate
                ? 'Clear to use the test card due date'
                : `Empty uses the due date${testCard.dueDate ? ` (${testCard.dueDate})` : ''}`
            }
            sx={{ flex: 1 }}
          />
        </Box>
        <TextField
          select
          label="Verdict rule"
          value={ruleKind}
          onChange={(event) => setRuleKind(event.target.value as RuleKind)}
          helperText={RULES.find((option) => option.value === ruleKind)?.help}
        >
          {RULES.map((option) => (
            <MenuItem key={option.value} value={option.value}>
              {option.label}
            </MenuItem>
          ))}
        </TextField>
        {ruleKind === 'targetByDueDate' && (
          <Box sx={{ display: 'flex', gap: 2 }}>
            {field('target', 'Target')}
            {field('minDays', 'Wait at least (days) before judging')}
          </Box>
        )}
        {(ruleKind === 'atLeast' || ruleKind === 'atMost') && (
          <Box sx={{ display: 'flex', gap: 2 }}>
            {field('value', ruleKind === 'atLeast' ? 'At least' : 'At most')}
            {field('minSample', 'Minimum sample (optional)')}
          </Box>
        )}
        {ruleKind === 'shareOf' && (
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            {field('keys', 'Keys, comma separated', {
              type: 'text',
              helperText: 'Rows of the breakdown that count toward the share',
            })}
            {field('atLeast', 'Share needed (%)')}
            {field('minSample', 'Minimum total')}
            {matchField}
          </Box>
        )}
        {ruleKind === 'topRank' && (
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            {field('key', 'Key', { type: 'text' })}
            {field('withinTop', 'Within the top')}
            {field('minDays', 'Wait at least (days)')}
            {matchField}
          </Box>
        )}
        {ruleKind === 'beats' && (
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            {field('key', 'Key', { type: 'text' })}
            {field('otherKey', 'Beats', { type: 'text' })}
            {field('minCompleteWeeks', 'Complete weeks before judging')}
            {matchField}
          </Box>
        )}
        {ruleKind === 'targetByDueDate' && !endDate && !testCard.dueDate && (
          <Alert severity="warning">
            This rule needs an end date. Set one, or give the test card a due date.
          </Alert>
        )}
        <Box sx={{ display: 'flex', gap: 2 }}>
          <TextField
            label="Title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder={metricLabel || 'e.g. Waitlist sign-ups'}
            sx={{ flex: 1 }}
          />
          <TextField
            label="Report link (optional)"
            value={externalUrl}
            onChange={(event) => setExternalUrl(event.target.value)}
            placeholder="https://analytics.google.com/…"
            sx={{ flex: 1 }}
          />
        </Box>
        <Box
          sx={{
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: '12px',
            p: 1.75,
            bgcolor: 'background.default',
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="overline" color="text.secondary" sx={{ lineHeight: 1.5 }}>
              Preview
            </Typography>
            <Box sx={{ flexGrow: 1 }} />
            <Button
              size="small"
              onClick={() => preview({ variables: { testCardId: testCard.id, input: input() } })}
              disabled={invalid || previewState.loading}
              startIcon={
                previewState.loading ? <CircularProgress size={12} color="inherit" /> : null
              }
            >
              Preview verdict
            </Button>
          </Box>
          <ErrorAlert
            error={previewState.error}
            label="Couldn't preview the verdict"
            action="load"
          />
          {previewResult ? (
            <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, mt: 0.5 }}>
              {!previewResult.error && <VerdictChip verdict={previewResult.verdict} />}
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {previewResult.error
                  ? sourceErrorMessage(previewResult.error).message
                  : previewResult.headline}
              </Typography>
            </Box>
          ) : (
            !previewState.error && (
              <Typography variant="caption" color="text.secondary">
                Check the query returns data and the rule reads the way you expect before saving.
              </Typography>
            )
          )}
        </Box>
        <ErrorAlert error={saveError} action="save" where="evidence dialog" />
      </Box>
    </Dialog>
  )
}

const EvidenceDialog = ({ open, ...props }: EvidenceDialogProps) =>
  open ? <EvidenceForm key={props.evidence?.id ?? 'new'} {...props} /> : null

export default EvidenceDialog
