import { Box, Button, CircularProgress, Paper, Typography } from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import ProviderMark from '../Analytics/ProviderMark'

type DashboardEmptyStateProps = {
  hasConnections: boolean
  onAddDataSource: () => void
  onAddPresets: () => void
  onAddWidget: () => void
  addingPresets: boolean
}

const DashboardEmptyState = ({
  hasConnections,
  onAddDataSource,
  onAddPresets,
  onAddWidget,
  addingPresets,
}: DashboardEmptyStateProps) => (
  <Paper variant="outlined" sx={{ borderRadius: '12px', py: 8, px: 3, textAlign: 'center' }}>
    <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1.25, mb: 2.5 }}>
      <ProviderMark provider="googleAnalytics" size={48} />
      <ProviderMark provider="searchConsole" size={48} />
      <ProviderMark provider="sender" size={48} />
    </Box>
    {hasConnections ? (
      <>
        <Typography variant="h6" component="h3" sx={{ mb: 1 }}>
          Your data sources are connected
        </Typography>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ maxWidth: 480, mx: 'auto', mb: 2.5 }}
        >
          Start with the recommended widgets for each data source and Active tests, or build your
          own.
        </Typography>
        <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1 }}>
          <Button
            variant="contained"
            onClick={onAddPresets}
            disabled={addingPresets}
            startIcon={addingPresets ? <CircularProgress size={14} color="inherit" /> : null}
          >
            Add recommended widgets
          </Button>
          <Button variant="outlined" color="inherit" startIcon={<AddIcon />} onClick={onAddWidget}>
            Add a widget
          </Button>
        </Box>
      </>
    ) : (
      <>
        <Typography variant="h6" component="h3" sx={{ mb: 1 }}>
          Connect analytics to this idea
        </Typography>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ maxWidth: 460, mx: 'auto', mb: 2.5 }}
        >
          See traffic, search and sign-ups next to your canvas, and use them as evidence for your
          test cards.
        </Typography>
        <Button variant="contained" startIcon={<AddIcon />} onClick={onAddDataSource}>
          Add a data source
        </Button>
      </>
    )}
  </Paper>
)

export default DashboardEmptyState
