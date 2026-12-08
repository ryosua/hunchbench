import { Box } from '@mui/material'
import { tint, toneColor } from 'theme/tokens'

type FactStanceChipProps = {
  supports: boolean
}

const FactStanceChip = ({ supports }: FactStanceChipProps) => {
  const tone = supports ? 'success' : 'error'
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.75,
        borderRadius: 99,
        px: 1,
        py: 0.125,
        fontSize: '0.6875rem',
        fontWeight: 600,
        lineHeight: 1.5,
        whiteSpace: 'nowrap',
        color: toneColor[tone],
        bgcolor: tint[tone],
      }}
    >
      <Box
        aria-hidden
        component="span"
        sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: 'currentColor' }}
      />
      {supports ? 'Supports' : 'Contradicts'}
    </Box>
  )
}

export default FactStanceChip
