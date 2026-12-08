import { Badge, IconButton } from '@mui/material'
import ScienceOutlinedIcon from '@mui/icons-material/ScienceOutlined'
import type { EvidenceSummary } from '../../graphql/analyticsTypes'
import { tint, toneColor } from '../../theme/tokens'
import { VERDICT_LABEL, VERDICT_TONE } from './verdicts'

type EvidenceButtonProps = {
  summary?: EvidenceSummary
  onClick: () => void
  disabled?: boolean
}

const EvidenceButton = ({ summary, onClick, disabled = false }: EvidenceButtonProps) => {
  const count = summary?.count ?? 0
  const verdict = summary?.verdict ?? null
  const label =
    count === 0
      ? 'Add evidence'
      : `Evidence (${count})${verdict ? `: ${VERDICT_LABEL[verdict]}` : ''}`
  return (
    <IconButton
      aria-label={label}
      title={label}
      size="small"
      onClick={onClick}
      disabled={disabled}
      sx={{
        p: 0.375,
        color: count ? 'primary.main' : 'text.secondary',
        bgcolor: count ? tint.primary : 'transparent',
        '&:hover': { color: 'primary.main', bgcolor: tint.primary },
      }}
    >
      <Badge
        badgeContent={count}
        invisible={count === 0}
        sx={{
          '& .MuiBadge-badge': {
            minWidth: 15,
            height: 15,
            px: 0.375,
            fontSize: '0.625rem',
            fontWeight: 700,
            color: '#FFFFFF',
            bgcolor: verdict ? toneColor[VERDICT_TONE[verdict]] : 'primary.main',
            border: '1.5px solid',
            borderColor: 'background.paper',
          },
        }}
      >
        <ScienceOutlinedIcon sx={{ fontSize: 18 }} />
      </Badge>
    </IconButton>
  )
}

export default EvidenceButton
