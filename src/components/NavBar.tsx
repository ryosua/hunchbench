import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Box, Typography } from '@mui/material'

type NavBarProps = {
  children?: ReactNode
}

const LogoMark = () => (
  <Box
    component="svg"
    viewBox="0 0 32 32"
    aria-hidden
    sx={{ width: 28, height: 28, flexShrink: 0, color: 'primary.main' }}
  >
    <rect width="32" height="32" rx="8" fill="currentColor" />
    <g
      fill="none"
      stroke="var(--mui-palette-primary-contrastText)"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="7" y="8" width="18" height="16" rx="2.5" />
      <path d="M13 8v10M19 8v10M7 18h18M16 18v6" />
    </g>
  </Box>
)

const NavBar = ({ children }: NavBarProps) => (
  <Box
    component="header"
    sx={{
      position: 'sticky',
      top: 0,
      zIndex: 'appBar',
      borderBottom: '1px solid',
      borderColor: 'divider',
      bgcolor: 'color-mix(in srgb, var(--mui-palette-background-default) 82%, transparent)',
      backdropFilter: 'saturate(1.4) blur(12px)',
    }}
  >
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        columnGap: 1.5,
        rowGap: 1,
        minHeight: 56,
        maxWidth: 1760,
        mx: 'auto',
        px: { xs: 2, md: 3 },
        py: 1,
      }}
    >
      <Box
        component={Link}
        to="/"
        aria-label="Hunchbench home"
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          color: 'text.primary',
          textDecoration: 'none',
          borderRadius: '8px',
          '&:focus-visible': {
            outline: '2px solid',
            outlineColor: 'primary.main',
            outlineOffset: 2,
          },
        }}
      >
        <LogoMark />
        <Typography
          component="span"
          sx={{
            display: { xs: 'none', sm: 'block' },
            fontWeight: 700,
            fontSize: '0.9375rem',
            letterSpacing: '-0.01em',
          }}
        >
          Hunchbench
        </Typography>
      </Box>
      {children}
    </Box>
  </Box>
)

export default NavBar
