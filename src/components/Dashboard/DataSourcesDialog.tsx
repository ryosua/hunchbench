import { useState } from 'react'
import { useMutation } from '@apollo/client/react'
import {
  Box,
  Button,
  IconButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Typography,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import Dialog from '../../domains/core/components/Dialog'
import {
  DELETE_ANALYTICS_CONNECTION,
  GET_ANALYTICS_CONNECTIONS,
  GET_DASHBOARD,
} from '../../graphql/analytics'
import type { AnalyticsConnection, AnalyticsProviderInfo } from '../../graphql/analyticsTypes'
import ProviderMark from '../Analytics/ProviderMark'
import ConnectionForm from './ConnectionForm'
import ErrorAlert from 'domains/core/components/ErrorAlert'
import { sourceErrorMessage } from 'domains/core/errors/sourceErrorMessage'

type DataSourcesDialogProps = {
  open: boolean
  onClose: () => void
  ideaId: string
  ideaName?: string
  connections: AnalyticsConnection[]
  providers: AnalyticsProviderInfo[]
}

type Editing = { provider: AnalyticsProviderInfo; connection?: AnalyticsConnection }

const checkedText = (connection: AnalyticsConnection) =>
  connection.lastCheckedAt
    ? ` · checked ${new Date(connection.lastCheckedAt).toLocaleString([], {
        dateStyle: 'medium',
        timeStyle: 'short',
      })}`
    : ''

const DataSourcesDialog = ({
  open,
  onClose,
  ideaId,
  ideaName,
  connections,
  providers,
}: DataSourcesDialogProps) => {
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null)
  const [editing, setEditing] = useState<Editing | null>(null)
  const [confirmingDelete, setConfirmingDelete] = useState<string | null>(null)
  const [deleteConnection, { error: deleteError, reset: resetDelete }] = useMutation(
    DELETE_ANALYTICS_CONNECTION,
    {
      refetchQueries: [
        { query: GET_ANALYTICS_CONNECTIONS, variables: { ideaId } },
        { query: GET_DASHBOARD, variables: { ideaId } },
      ],
    }
  )

  const handleClose = () => {
    setEditing(null)
    setConfirmingDelete(null)
    resetDelete()
    onClose()
  }

  const handleDelete = async (id: string) => {
    try {
      await deleteConnection({ variables: { id } })
    } catch {
      return
    } finally {
      setConfirmingDelete(null)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      title={ideaName ? `Data sources for "${ideaName}"` : 'Data sources'}
      hideActions
    >
      {editing ? (
        <ConnectionForm
          ideaId={ideaId}
          provider={editing.provider}
          connection={editing.connection}
          onDone={() => setEditing(null)}
          onCancel={() => setEditing(null)}
        />
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
          {connections.length === 0 && (
            <Typography variant="body2" color="text.secondary">
              No data sources yet. Connect one to see its numbers on the dashboard and use them as
              evidence for test cards.
            </Typography>
          )}
          <ErrorAlert error={deleteError} label="Couldn't remove the data source" action="delete" />
          {connections.map((connection) => {
            const provider = providers.find((candidate) => candidate.key === connection.provider)
            return (
              <Box
                key={connection.id}
                component="section"
                aria-label={`${connection.providerLabel} ${connection.name}`}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1.5,
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: '12px',
                  p: 1.5,
                }}
              >
                <ProviderMark provider={connection.provider} size={36} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="subtitle2">
                    {connection.providerLabel} · {connection.name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" component="p">
                    {connection.description}
                  </Typography>
                  <Typography
                    variant="caption"
                    component="p"
                    sx={{
                      fontWeight: 600,
                      color: connection.lastError ? 'error.main' : 'success.main',
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {connection.lastError
                      ? `● ${
                          sourceErrorMessage({
                            kind: connection.lastErrorKind ?? 'other',
                            provider: connection.providerLabel,
                          }).message
                        }`
                      : `● Connected${checkedText(connection)}`}
                  </Typography>
                  {confirmingDelete === connection.id && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
                      <Typography variant="caption">
                        Delete this data source and its {connection.widgetCount} widget
                        {connection.widgetCount === 1 ? '' : 's'}?
                        {connection.keyMetricCount > 0 &&
                          ` ${connection.keyMetricCount} key metric${connection.keyMetricCount === 1 ? '' : 's'} will go back to plain text.`}
                      </Typography>
                      <Button
                        size="small"
                        color="error"
                        onClick={() => handleDelete(connection.id)}
                      >
                        Delete
                      </Button>
                      <Button
                        size="small"
                        color="inherit"
                        onClick={() => setConfirmingDelete(null)}
                      >
                        Keep
                      </Button>
                    </Box>
                  )}
                </Box>
                <IconButton
                  aria-label={`Edit ${connection.name}`}
                  size="small"
                  disabled={!provider}
                  onClick={() => provider && setEditing({ provider, connection })}
                >
                  <EditOutlinedIcon fontSize="small" />
                </IconButton>
                <IconButton
                  aria-label={`Delete ${connection.name}`}
                  size="small"
                  onClick={() => {
                    resetDelete()
                    setConfirmingDelete(connection.id)
                  }}
                  sx={{ '&:hover': { color: 'error.main' } }}
                >
                  <DeleteOutlinedIcon fontSize="small" />
                </IconButton>
              </Box>
            )
          })}
          <Box>
            <Button
              variant="outlined"
              color="inherit"
              startIcon={<AddIcon />}
              onClick={(event) => setMenuAnchor(event.currentTarget)}
              aria-haspopup="menu"
            >
              Add data source
            </Button>
            <Menu
              anchorEl={menuAnchor}
              open={Boolean(menuAnchor)}
              onClose={() => setMenuAnchor(null)}
            >
              {providers.map((provider) => (
                <MenuItem
                  key={provider.key}
                  onClick={() => {
                    setMenuAnchor(null)
                    setEditing({ provider })
                  }}
                >
                  <ListItemIcon sx={{ mr: 1 }}>
                    <ProviderMark provider={provider.key} size={28} />
                  </ListItemIcon>
                  <ListItemText primary={provider.label} secondary={provider.description} />
                </MenuItem>
              ))}
            </Menu>
          </Box>
        </Box>
      )}
    </Dialog>
  )
}

export default DataSourcesDialog
