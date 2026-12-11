import { useEffect, useMemo, useState } from 'react'
import { Routes, Route, Link, Navigate, useMatch, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery } from '@apollo/client/react'
import LeanCanvas from './LeanCanvas'
import TestCards from './TestCards'
import Dashboard from './Dashboard'
import TwoHourValidation from './TwoHourValidation'
import AddIcon from '@mui/icons-material/Add'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import StarRoundedIcon from '@mui/icons-material/StarRounded'
import StarBorderRoundedIcon from '@mui/icons-material/StarBorderRounded'
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome'
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined'
import {
  Box,
  Typography,
  Tabs,
  Tab,
  TextField,
  MenuItem,
  Button,
  IconButton,
  CircularProgress,
} from '@mui/material'
import { CREATE_IDEA, DELETE_IDEA, SET_DEFAULT_IDEA, UPDATE_IDEA } from '../graphql/mutations'
import { GET_IDEAS } from '../graphql/queries'
import type { GetIdeasQueryResult, Idea } from '../graphql/types'
import CreateIdeaDialog from './Idea/CreateIdeaDialog'
import DeleteIdeaDialog from './Idea/DeleteIdeaDialog'
import EditIdeaDialog from './Idea/EditIdeaDialog'
import ClaudeMcpDrawer from './ClaudeMcp/ClaudeMcpDrawer'
import ColorModeToggle from './ColorModeToggle'
import NavBar from './NavBar'
import {
  SETTINGS_PATH,
  dashboardPath,
  ideaPath,
  landingPath,
  testCardsPath,
  validationPath,
} from '../routing/paths'
import { visuallyHidden } from '../theme/tokens'
import ErrorAlert from 'domains/core/components/ErrorAlert'

type IdeaInput = { name: string; description?: string }

type TabKey = 'canvas' | 'testCards' | 'dashboard' | 'validation'

const TAB_PATHS: Record<TabKey, (ideaId: string) => string> = {
  canvas: ideaPath,
  testCards: (ideaId) => testCardsPath(ideaId),
  dashboard: dashboardPath,
  validation: validationPath,
}

const LANDING_TABS: TabKey[] = ['canvas', 'validation']

const TAB_INDEX: Record<TabKey, number> = { validation: 0, canvas: 1, testCards: 2, dashboard: 3 }

const refetchIdeas = { refetchQueries: [{ query: GET_IDEAS }], awaitRefetchQueries: true }

const IdeaPage = () => {
  const navigate = useNavigate()
  const { ideaId: selectedIdeaId = '' } = useParams<{ ideaId: string }>()
  const isTestCardsTab = useMatch('/ideas/:ideaId/test-cards') !== null
  const isDashboardTab = useMatch('/ideas/:ideaId/dashboard') !== null
  const isValidationTab = useMatch('/ideas/:ideaId/validation') !== null
  const activeTab: TabKey = isTestCardsTab
    ? 'testCards'
    : isDashboardTab
      ? 'dashboard'
      : isValidationTab
        ? 'validation'
        : 'canvas'
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [isClaudeMcpOpen, setIsClaudeMcpOpen] = useState(false)
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const {
    data: ideasData,
    loading: ideasLoading,
    error: ideasError,
    refetch: refetchIdeaList,
  } = useQuery<GetIdeasQueryResult>(GET_IDEAS)
  const ideaOptions = useMemo(() => ideasData?.ideas ?? [], [ideasData?.ideas])
  const [deleteIdea, { loading: deletingIdea, error: deleteIdeaError }] = useMutation(
    DELETE_IDEA,
    refetchIdeas
  )
  const [updateIdea, { loading: updatingIdea, error: updateIdeaError }] = useMutation(
    UPDATE_IDEA,
    refetchIdeas
  )
  const [setDefaultIdea, { loading: settingDefault, error: setDefaultError }] = useMutation(
    SET_DEFAULT_IDEA,
    refetchIdeas
  )
  const [createIdea, { loading: creatingIdea, error: createIdeaError }] = useMutation<{
    createIdea: { id: string }
  }>(CREATE_IDEA, refetchIdeas)

  const selectedIdea = ideaOptions.find((idea: Idea) => idea.id === selectedIdeaId)
  const isSelectedIdeaValid = selectedIdea !== undefined
  const selectedCanvasId = selectedIdea?.canvas.id ?? ''

  useEffect(() => {
    if (!ideaOptions.length || isSelectedIdeaValid) {
      return
    }

    const fallbackIdea = ideaOptions.find((idea) => idea.isDefault) ?? ideaOptions[0]
    const fallbackPath =
      activeTab === 'canvas' ? landingPath(fallbackIdea) : TAB_PATHS[activeTab](fallbackIdea.id)
    navigate(fallbackPath, { replace: true })
  }, [ideaOptions, isSelectedIdeaValid, activeTab, navigate])

  const latestIdeas = async () => {
    try {
      const { data } = await refetchIdeaList()
      return data?.ideas ?? ideaOptions
    } catch (err) {
      console.error(err)
      return ideaOptions
    }
  }

  const handleSelectIdea = async (ideaId: string) => {
    if (!LANDING_TABS.includes(activeTab)) {
      navigate(TAB_PATHS[activeTab](ideaId))
      return
    }
    const idea = (await latestIdeas()).find(({ id }) => id === ideaId)
    navigate(idea ? landingPath(idea) : ideaPath(ideaId))
  }
  const canDeleteIdea = useMemo(
    () => ideaOptions.length > 1 && !ideasLoading,
    [ideaOptions.length, ideasLoading]
  )

  const handleConfirmDeleteIdea = async () => {
    try {
      await deleteIdea({ variables: { id: selectedIdeaId } })
      setIsDeleteDialogOpen(false)
    } catch (err) {
      console.error(err)
    }
  }

  const handleSetDefaultIdea = async () => {
    if (!selectedIdeaId) {
      return
    }
    try {
      await setDefaultIdea({ variables: { id: selectedIdeaId } })
    } catch (err) {
      console.error(err)
    }
  }

  const handleCreateIdea = async (input: IdeaInput) => {
    try {
      const result = await createIdea({ variables: { input } })
      const newIdeaId = result.data?.createIdea.id
      if (!newIdeaId) {
        return
      }

      setIsCreateDialogOpen(false)
      navigate(validationPath(newIdeaId))
    } catch (err) {
      console.error(err)
    }
  }

  const handleUpdateIdea = async (input: IdeaInput) => {
    if (!selectedIdeaId) {
      return
    }

    try {
      await updateIdea({ variables: { id: selectedIdeaId, input } })
      setIsEditDialogOpen(false)
    } catch (err) {
      console.error(err)
    }
  }

  const isDefaultIdea = selectedIdea?.isDefault ?? false
  const defaultLabel = isDefaultIdea ? 'Default Idea' : 'Set as Default Idea'
  const errors = [
    { error: ideasError, label: "Couldn't load your ideas", action: 'load' as const },
    { error: createIdeaError, label: "Couldn't create the idea", action: 'save' as const },
    { error: deleteIdeaError, label: "Couldn't delete the idea", action: 'delete' as const },
    { error: updateIdeaError, label: "Couldn't update the idea", action: 'save' as const },
    { error: setDefaultError, label: "Couldn't set the default idea", action: 'save' as const },
  ].filter(({ error }) => Boolean(error))

  return (
    <>
      <NavBar>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.25, minWidth: 0 }}>
          <TextField
            select
            variant="standard"
            label="Active Idea"
            value={isSelectedIdeaValid ? selectedIdeaId : ''}
            onChange={(event) => handleSelectIdea(event.target.value)}
            disabled={ideasLoading || !ideaOptions.length}
            slotProps={{
              inputLabel: { sx: visuallyHidden },
              input: { disableUnderline: true },
            }}
            sx={{
              minWidth: 120,
              maxWidth: { xs: 180, sm: 280 },
              mr: 0.5,
              '& .MuiInput-root': { marginTop: '0 !important' },
              '& .MuiSelect-select': {
                py: 0.75,
                pl: 1.25,
                fontSize: '0.9375rem',
                fontWeight: 600,
                borderRadius: '8px',
                transition: 'background-color 120ms',
                '&:hover, &:focus': { bgcolor: 'action.hover', borderRadius: '8px' },
              },
              '& .MuiSelect-select.MuiSelect-select': { pr: 4 },
              '& .MuiSelect-icon': { right: 6, fontSize: '1.25rem' },
            }}
          >
            {ideaOptions.map((idea: Idea) => (
              <MenuItem key={idea.id} value={idea.id}>
                {idea.name}
              </MenuItem>
            ))}
          </TextField>
          <IconButton
            aria-label={defaultLabel}
            size="small"
            onClick={handleSetDefaultIdea}
            disabled={!isSelectedIdeaValid || ideasLoading || settingDefault || isDefaultIdea}
            title={defaultLabel}
            sx={isDefaultIdea ? { '&.Mui-disabled': { color: 'warning.main' } } : undefined}
          >
            {isDefaultIdea ? (
              <StarRoundedIcon fontSize="small" />
            ) : (
              <StarBorderRoundedIcon fontSize="small" />
            )}
          </IconButton>
          <IconButton
            aria-label="Edit Idea"
            size="small"
            onClick={() => setIsEditDialogOpen(true)}
            disabled={!isSelectedIdeaValid || ideasLoading || updatingIdea || deletingIdea}
            title="Edit Idea"
          >
            <EditOutlinedIcon fontSize="small" />
          </IconButton>
          <IconButton
            aria-label="Delete Idea"
            size="small"
            onClick={() => setIsDeleteDialogOpen(true)}
            disabled={!canDeleteIdea || deletingIdea}
            title="Delete Idea"
            sx={{ '&:hover': { color: 'error.main' } }}
          >
            <DeleteOutlinedIcon fontSize="small" />
          </IconButton>
          <Button
            size="small"
            color="inherit"
            aria-label="New Idea"
            startIcon={<AddIcon />}
            onClick={() => setIsCreateDialogOpen(true)}
            disabled={ideasLoading}
            sx={{
              ml: 0.5,
              minWidth: 0,
              color: 'text.secondary',
              '&:hover': { color: 'text.primary' },
              '& .MuiButton-startIcon': { mr: { xs: 0, md: 0.75 }, ml: { xs: 0, md: -0.25 } },
            }}
          >
            <Box component="span" sx={{ display: { xs: 'none', md: 'inline' } }}>
              New Idea
            </Box>
          </Button>
        </Box>

        <Box sx={{ flexGrow: 1 }} />

        <Tabs value={TAB_INDEX[activeTab]} aria-label="navigation tabs">
          <Tab label="2-Hour Validation" component={Link} to={validationPath(selectedIdeaId)} />
          <Tab label="Canvas" component={Link} to={ideaPath(selectedIdeaId)} />
          <Tab label="Test Cards" component={Link} to={testCardsPath(selectedIdeaId)} />
          <Tab label="Dashboard" component={Link} to={dashboardPath(selectedIdeaId)} />
        </Tabs>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Button
            variant="outlined"
            size="small"
            color="inherit"
            startIcon={<AutoAwesomeIcon sx={{ color: 'primary.main' }} />}
            onClick={() => setIsClaudeMcpOpen(true)}
            sx={{ bgcolor: 'background.paper' }}
          >
            Use with Claude
          </Button>
          <IconButton
            component={Link}
            to={SETTINGS_PATH}
            aria-label="Settings"
            title="Settings"
            size="small"
          >
            <SettingsOutlinedIcon fontSize="small" />
          </IconButton>
          <ColorModeToggle />
        </Box>
      </NavBar>

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          display: 'flex',
          flexDirection: 'column',
          width: '100%',
          maxWidth: 1760,
          mx: 'auto',
          px: { xs: 2, md: 3 },
          pt: 2,
          pb: 3,
        }}
      >
        {errors.map(({ error, label, action }) => (
          <ErrorAlert key={label} error={error} label={label} action={action} sx={{ mb: 1.5 }} />
        ))}

        {selectedIdea?.description && (
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5, maxWidth: '80ch' }}>
            {selectedIdea.description}
          </Typography>
        )}

        <Box sx={{ flexGrow: 1, display: 'flex', minWidth: 0 }}>
          {isSelectedIdeaValid ? (
            <Routes>
              <Route
                index
                element={<LeanCanvas ideaId={selectedIdeaId} selectedCanvasId={selectedCanvasId} />}
              />
              <Route
                path="test-cards"
                element={<TestCards ideaId={selectedIdeaId} canvasId={selectedCanvasId} />}
              />
              <Route
                path="dashboard"
                element={
                  <Dashboard
                    ideaId={selectedIdeaId}
                    canvasId={selectedCanvasId}
                    ideaName={selectedIdea?.name}
                  />
                }
              />
              <Route
                path="validation"
                element={<TwoHourValidation ideaId={selectedIdeaId} canvasId={selectedCanvasId} />}
              />
              <Route path="*" element={<Navigate to={ideaPath(selectedIdeaId)} replace />} />
            </Routes>
          ) : (
            !ideasError && (
              <Box sx={{ display: 'flex', justifyContent: 'center', flexGrow: 1, pt: 10 }}>
                <CircularProgress size={28} />
              </Box>
            )
          )}
        </Box>
      </Box>

      <CreateIdeaDialog
        open={isCreateDialogOpen}
        onClose={() => setIsCreateDialogOpen(false)}
        onCreate={handleCreateIdea}
        loading={creatingIdea}
      />
      <DeleteIdeaDialog
        open={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onConfirm={handleConfirmDeleteIdea}
        loading={deletingIdea}
        ideaName={selectedIdea?.name}
      />
      <EditIdeaDialog
        open={isEditDialogOpen}
        onClose={() => setIsEditDialogOpen(false)}
        onSave={handleUpdateIdea}
        loading={updatingIdea}
        initialName={selectedIdea?.name}
        initialDescription={selectedIdea?.description}
      />
      <ClaudeMcpDrawer
        open={isClaudeMcpOpen}
        onClose={() => setIsClaudeMcpOpen(false)}
        ideaName={selectedIdea?.name}
      />
    </>
  )
}

export default IdeaPage
