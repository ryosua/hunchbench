import { Box } from '@mui/material'
import { PROVIDER_MARKS } from './providerMarks'

type ProviderMarkProps = {
  provider: string
  size?: number
}

const ProviderMark = ({ provider, size = 32 }: ProviderMarkProps) => {
  const mark = PROVIDER_MARKS[provider] ?? {
    text: provider.slice(0, 2).toUpperCase(),
    color: '#6B6A63',
  }
  return (
    <Box
      aria-hidden
      sx={{
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: `${Math.round(size / 4)}px`,
        bgcolor: mark.color,
        color: '#FFFFFF',
        display: 'grid',
        placeItems: 'center',
        fontWeight: 800,
        fontSize: size * 0.32,
        letterSpacing: '-0.02em',
      }}
    >
      {mark.text}
    </Box>
  )
}

export default ProviderMark
