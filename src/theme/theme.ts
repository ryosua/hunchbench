import { createTheme } from '@mui/material/styles'
import { darkTokens, lightTokens, surface } from './tokens'

const fontFamily =
  '"Figtree Variable", system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", sans-serif'

const divider = 'var(--mui-palette-divider)'
const focusRing = {
  outline: '2px solid var(--mui-palette-primary-main)',
  outlineOffset: 2,
}

const theme = createTheme({
  cssVariables: { colorSchemeSelector: 'class' },
  colorSchemes: {
    light: {
      palette: {
        primary: { main: '#4F46E5', contrastText: '#FFFFFF' },
        success: { main: '#17803D' },
        warning: { main: '#B45309' },
        error: { main: '#C4302B' },
        info: { main: '#2563EB' },
        background: { default: '#F7F6F2', paper: '#FFFFFF' },
        text: { primary: '#1B1A17', secondary: '#66625A' },
        divider: 'rgba(27, 26, 23, 0.12)',
      },
    },
    dark: {
      palette: {
        primary: { main: '#A5A0FF', contrastText: '#15142B' },
        success: { main: '#4ADE80' },
        warning: { main: '#FBBF24' },
        error: { main: '#F87171' },
        info: { main: '#60A5FA' },
        background: { default: '#121211', paper: '#1E1E1C' },
        text: { primary: '#EEECE6', secondary: '#A6A39B' },
        divider: 'rgba(255, 255, 255, 0.12)',
      },
    },
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily,
    h5: { fontSize: '1.25rem', fontWeight: 700, letterSpacing: '-0.01em' },
    h6: { fontSize: '1.0625rem', fontWeight: 650, letterSpacing: '-0.005em' },
    subtitle1: { fontSize: '0.9375rem', fontWeight: 600 },
    subtitle2: { fontSize: '0.875rem', fontWeight: 600 },
    body1: { fontSize: '0.9375rem', lineHeight: 1.55 },
    body2: { fontSize: '0.875rem', lineHeight: 1.5 },
    caption: { fontSize: '0.75rem', lineHeight: 1.45 },
    button: { textTransform: 'none', fontWeight: 600, letterSpacing: 0 },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        ':root': lightTokens,
        '.dark': darkTokens,
        body: {
          WebkitFontSmoothing: 'antialiased',
          MozOsxFontSmoothing: 'grayscale',
          textRendering: 'optimizeLegibility',
        },
        '*': { scrollbarWidth: 'thin', scrollbarColor: `${divider} transparent` },
        '::selection': { backgroundColor: 'var(--lc-tint-primary)' },
        '@media (prefers-reduced-motion: reduce)': {
          '*, *::before, *::after': {
            animationDuration: '0.01ms !important',
            transitionDuration: '0.01ms !important',
          },
        },
      },
    },
    MuiButtonBase: {
      defaultProps: { disableRipple: true },
      styleOverrides: {
        root: { '&.Mui-focusVisible': focusRing },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: 8,
          paddingInline: 14,
          minHeight: 36,
          whiteSpace: 'nowrap',
          transition: 'background-color 120ms, border-color 120ms, color 120ms',
        },
        sizeSmall: { minHeight: 30, paddingInline: 10, fontSize: '0.8125rem' },
        outlined: { borderColor: divider },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: { borderRadius: 8, transition: 'background-color 120ms, color 120ms' },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: { backgroundImage: 'none' },
        outlined: { borderColor: divider },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 16,
          border: `1px solid ${divider}`,
          boxShadow: surface.overlayShadow,
        },
      },
    },
    MuiBackdrop: {
      styleOverrides: {
        root: {
          '&:not(.MuiBackdrop-invisible)': {
            backgroundColor: 'rgba(18, 18, 17, 0.45)',
          },
        },
      },
    },
    MuiDialogTitle: {
      styleOverrides: { root: { fontSize: '1.0625rem', fontWeight: 650 } },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: { boxShadow: surface.overlayShadow, borderLeft: `1px solid ${divider}` },
      },
    },
    MuiMenu: {
      styleOverrides: {
        paper: {
          borderRadius: 10,
          border: `1px solid ${divider}`,
          boxShadow: surface.raisedShadow,
          marginTop: 4,
        },
        list: { padding: 4 },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: { borderRadius: 6, fontSize: '0.875rem', minHeight: 34 },
      },
    },
    MuiListSubheader: {
      styleOverrides: {
        root: {
          fontSize: '0.6875rem',
          fontWeight: 600,
          letterSpacing: '0.04em',
          textTransform: 'uppercase',
          lineHeight: '30px',
          backgroundColor: 'var(--mui-palette-background-paper)',
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          '&:hover:not(.Mui-focused):not(.Mui-error):not(.Mui-disabled) .MuiOutlinedInput-notchedOutline':
            { borderColor: 'var(--mui-palette-text-secondary)' },
        },
        notchedOutline: { borderColor: divider, transition: 'border-color 120ms' },
      },
    },
    MuiTabs: {
      styleOverrides: {
        root: {
          minHeight: 0,
          padding: 3,
          borderRadius: 10,
          backgroundColor: surface.sunken,
        },
        indicator: {
          height: '100%',
          borderRadius: 7,
          backgroundColor: 'var(--mui-palette-background-paper)',
          boxShadow: '0 1px 2px rgba(0, 0, 0, 0.14)',
        },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: {
          zIndex: 1,
          minHeight: 30,
          minWidth: 0,
          padding: '4px 14px',
          borderRadius: 7,
          fontSize: '0.8125rem',
          color: 'var(--mui-palette-text-secondary)',
          transition: 'color 120ms',
          '&:hover': { color: 'var(--mui-palette-text-primary)' },
          '&.Mui-selected': { color: 'var(--mui-palette-text-primary)' },
        },
      },
    },
    MuiChip: {
      styleOverrides: { root: { borderRadius: 6, fontWeight: 500 } },
    },
    MuiAlert: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          fontSize: '0.8125rem',
          alignItems: 'center',
          '&.MuiAlert-standard.MuiAlert-colorError': { backgroundColor: 'var(--lc-tint-error)' },
          '&.MuiAlert-standard.MuiAlert-colorWarning': {
            backgroundColor: 'var(--lc-tint-warning)',
          },
          '&.MuiAlert-standard.MuiAlert-colorInfo': { backgroundColor: 'var(--lc-tint-info)' },
          '&.MuiAlert-standard.MuiAlert-colorSuccess': {
            backgroundColor: 'var(--lc-tint-success)',
          },
        },
      },
    },
    MuiTooltip: {
      defaultProps: { arrow: true },
      styleOverrides: {
        tooltip: { fontSize: '0.75rem', fontWeight: 500, borderRadius: 6 },
      },
    },
  },
})

export default theme
