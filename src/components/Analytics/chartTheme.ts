import type { Theme } from '@mui/material/styles'

export const chartPalette = (theme: Theme) => theme.vars?.palette ?? theme.palette

export const tooltipStyles = (palette: ReturnType<typeof chartPalette>) => ({
  contentStyle: {
    backgroundColor: palette.background.paper,
    border: `1px solid ${palette.divider}`,
    borderRadius: 8,
    fontSize: 12,
  },
  labelStyle: { color: palette.text.secondary },
})
