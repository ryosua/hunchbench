import { Box } from '@mui/material'
import type { Verdict } from '../../graphql/analyticsTypes'
import { tint, toneColor } from '../../theme/tokens'
import type { Tone } from '../../theme/tokens'
import { VERDICT_LABEL, VERDICT_TONE } from './verdicts'

type VerdictChipProps = {
  verdict: Verdict | null
  label?: string
  size?: 'small' | 'medium'
}

const VerdictChip = ({ verdict, label, size = 'medium' }: VerdictChipProps) => {
  const tone: Tone = verdict ? VERDICT_TONE[verdict] : 'info'
  const text = label ?? (verdict ? VERDICT_LABEL[verdict] : 'Context only')
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.75,
        flexShrink: 0,
        borderRadius: 99,
        px: size === 'small' ? 1 : 1.25,
        py: size === 'small' ? 0.125 : 0.375,
        fontSize: size === 'small' ? '0.6875rem' : '0.75rem',
        fontWeight: 600,
        lineHeight: 1.5,
        whiteSpace: 'nowrap',
        color: tone === 'neutral' ? 'text.secondary' : toneColor[tone],
        bgcolor: tint[tone],
      }}
    >
      <Box
        aria-hidden
        component="span"
        sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: 'currentColor' }}
      />
      {text}
    </Box>
  )
}

export default VerdictChip
