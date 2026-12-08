import { describe, expect, it } from 'vitest'
import { createTheme } from '@mui/material/styles'
import theme from '../../theme/theme'
import { chartPalette, tooltipStyles } from './chartTheme'

describe('chartPalette', () => {
  it('uses CSS variables so chart colors follow the active color scheme', () => {
    const palette = chartPalette(theme)
    expect(palette.background.paper).toMatch(/^var\(--mui-palette-background-paper[,)]/)
    expect(palette.text.secondary).toMatch(/^var\(--mui-palette-text-secondary[,)]/)
  })

  it('falls back to the plain palette for themes without CSS variables', () => {
    const plain = createTheme()
    expect(chartPalette(plain)).toBe(plain.palette)
  })
})

describe('tooltipStyles', () => {
  it('gives the tooltip a themed background and a themed label color', () => {
    const { contentStyle, labelStyle } = tooltipStyles(chartPalette(theme))
    expect(contentStyle.backgroundColor).toMatch(/^var\(--mui-palette-background-paper[,)]/)
    expect(labelStyle.color).toMatch(/^var\(--mui-palette-text-secondary[,)]/)
  })
})
