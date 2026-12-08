import { Box, Drawer, IconButton, Typography } from '@mui/material'
import CloseIcon from '@mui/icons-material/Close'
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome'
import McpInstructions from './McpInstructions'
import { tint } from 'theme/tokens'

const apiUrl = new URL(
  import.meta.env.VITE_API_URL || '/graphql',
  window.location.origin
).toString()

type ClaudeMcpDrawerProps = {
  open: boolean
  onClose: () => void
  ideaName?: string
}

const ClaudeMcpDrawer = ({ open, onClose, ideaName }: ClaudeMcpDrawerProps) => (
  <Drawer
    anchor="right"
    open={open}
    onClose={onClose}
    slotProps={{ paper: { sx: { width: { xs: '100%', sm: 440 } } } }}
  >
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 2, py: 1.5 }}>
        <Box
          aria-hidden
          sx={{
            display: 'grid',
            placeItems: 'center',
            width: 28,
            height: 28,
            borderRadius: '8px',
            bgcolor: tint.primary,
            color: 'primary.main',
          }}
        >
          <AutoAwesomeIcon sx={{ fontSize: 16 }} />
        </Box>
        <Typography variant="subtitle1" component="h2" sx={{ flexGrow: 1 }}>
          Use with Claude (MCP)
        </Typography>
        <IconButton size="small" onClick={onClose} aria-label="Close Use with Claude">
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>
      <Box sx={{ flex: 1, overflowY: 'auto', p: 2, pt: 0.5 }}>
        <McpInstructions graphqlUrl={apiUrl} ideaName={ideaName} />
      </Box>
    </Box>
  </Drawer>
)

export default ClaudeMcpDrawer
