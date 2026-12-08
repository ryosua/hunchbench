import { Link } from 'react-router-dom'
import { Box, Button, Paper, Stack, Typography } from '@mui/material'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import ColorModeToggle from '../ColorModeToggle'
import NavBar from '../NavBar'
import { desktopBridge } from '../../desktop/bridge'
import DatabaseSettings from './DatabaseSettings'
import GoogleServiceAccountSettings from './GoogleServiceAccountSettings'

const SettingsPage = () => (
  <>
    <NavBar>
      <Button
        component={Link}
        to="/"
        size="small"
        color="inherit"
        startIcon={<ArrowBackIcon />}
        sx={{ color: 'text.secondary' }}
      >
        Back to ideas
      </Button>
      <Box sx={{ flexGrow: 1 }} />
      <ColorModeToggle />
    </NavBar>
    <Box component="main" sx={{ width: '100%', maxWidth: 760, mx: 'auto', px: 2, py: 4 }}>
      <Typography variant="h5" component="h1" sx={{ mb: 3 }}>
        Settings
      </Typography>
      <Stack spacing={2}>
        <Paper variant="outlined" sx={{ p: 3 }}>
          <GoogleServiceAccountSettings />
        </Paper>
        {desktopBridge() && (
          <Paper variant="outlined" sx={{ p: 3 }}>
            <DatabaseSettings />
          </Paper>
        )}
      </Stack>
    </Box>
  </>
)

export default SettingsPage
