export type Tone = 'neutral' | 'primary' | 'success' | 'warning' | 'error' | 'info'

export const tint: Record<Tone, string> = {
  neutral: 'var(--lc-tint-neutral)',
  primary: 'var(--lc-tint-primary)',
  success: 'var(--lc-tint-success)',
  warning: 'var(--lc-tint-warning)',
  error: 'var(--lc-tint-error)',
  info: 'var(--lc-tint-info)',
}

export const toneColor: Record<Tone, string> = {
  neutral: 'var(--lc-neutral-main)',
  primary: 'primary.main',
  success: 'success.main',
  warning: 'warning.main',
  error: 'error.main',
  info: 'info.main',
}

export const surface = {
  sunken: 'var(--lc-surface-sunken)',
  raisedShadow: 'var(--lc-shadow-raised)',
  overlayShadow: 'var(--lc-shadow-overlay)',
}

export const lightTokens = {
  '--lc-tint-neutral': '#F0EEE8',
  '--lc-tint-primary': '#ECEBFD',
  '--lc-tint-success': '#E4F3E8',
  '--lc-tint-warning': '#FBEFD5',
  '--lc-tint-error': '#FBE7E4',
  '--lc-tint-info': '#E4EDFC',
  '--lc-neutral-main': '#A19D94',
  '--lc-surface-sunken': '#EFEDE7',
  '--lc-shadow-raised': '0 1px 2px rgba(27, 26, 23, 0.06), 0 4px 12px rgba(27, 26, 23, 0.06)',
  '--lc-shadow-overlay': '0 8px 24px rgba(27, 26, 23, 0.12), 0 24px 64px rgba(27, 26, 23, 0.14)',
}

export const darkTokens: typeof lightTokens = {
  '--lc-tint-neutral': 'rgba(255, 255, 255, 0.06)',
  '--lc-tint-primary': 'rgba(165, 160, 255, 0.16)',
  '--lc-tint-success': 'rgba(74, 222, 128, 0.14)',
  '--lc-tint-warning': 'rgba(251, 191, 36, 0.14)',
  '--lc-tint-error': 'rgba(248, 113, 113, 0.15)',
  '--lc-tint-info': 'rgba(96, 165, 250, 0.15)',
  '--lc-neutral-main': '#7C7A74',
  '--lc-surface-sunken': '#1B1B19',
  '--lc-shadow-raised': '0 1px 2px rgba(0, 0, 0, 0.4), 0 4px 12px rgba(0, 0, 0, 0.3)',
  '--lc-shadow-overlay': '0 8px 24px rgba(0, 0, 0, 0.5), 0 24px 64px rgba(0, 0, 0, 0.5)',
}

export const visuallyHidden = {
  border: 0,
  clip: 'rect(0 0 0 0)',
  height: '1px',
  margin: '-1px',
  overflow: 'hidden',
  padding: 0,
  position: 'absolute',
  whiteSpace: 'nowrap',
  width: '1px',
} as const

export const fieldLabelSx = {
  display: 'block',
  fontSize: '0.6875rem',
  fontWeight: 600,
  letterSpacing: '0.04em',
  textTransform: 'uppercase',
  color: 'text.secondary',
  mb: 0.25,
} as const
