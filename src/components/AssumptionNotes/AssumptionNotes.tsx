import { useState } from 'react'
import { useMutation } from '@apollo/client/react'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import { Box, Button, IconButton, Stack, TextField, Typography } from '@mui/material'
import type { Assumption, AssumptionNote } from 'graphql/types'
import {
  CREATE_ASSUMPTION_NOTE,
  DELETE_ASSUMPTION_NOTE,
  UPDATE_ASSUMPTION_NOTE,
  getAssumptionNoteRefetchOptions,
} from 'graphql/mutations'
import Dialog from 'domains/core/components/Dialog'
import { surface } from 'theme/tokens'
import ErrorAlert from 'domains/core/components/ErrorAlert'

type AssumptionNotesProps = {
  assumption: Assumption
  canvasId: string
  open: boolean
  onClose: () => void
}

const noteSx = {
  p: 1.25,
  borderRadius: '8px',
  bgcolor: surface.sunken,
  overflowWrap: 'anywhere',
}

const DATE_TIME_FORMAT: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
}

const AssumptionNotes = ({ assumption, canvasId, open, onClose }: AssumptionNotesProps) => {
  const [noteContent, setNoteContent] = useState('')
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null)
  const [editingContent, setEditingContent] = useState('')

  const refetchOptions = getAssumptionNoteRefetchOptions(canvasId)

  const [createNote, { loading: creatingNote, error: createError }] = useMutation(
    CREATE_ASSUMPTION_NOTE,
    refetchOptions
  )
  const [updateNote, { loading: updatingNote, error: updateError }] = useMutation(
    UPDATE_ASSUMPTION_NOTE,
    refetchOptions
  )
  const [deleteNote, { loading: deletingNote, error: deleteError }] = useMutation(
    DELETE_ASSUMPTION_NOTE,
    refetchOptions
  )

  const canSubmitNote = noteContent.trim().length > 0 && !creatingNote
  const canSaveEdit = editingContent.trim().length > 0 && !updatingNote

  const handleAddNote = async () => {
    if (!canSubmitNote) {
      return
    }

    await createNote({
      variables: {
        input: {
          assumptionId: assumption.id,
          content: noteContent.trim(),
        },
      },
    })

    setNoteContent('')
  }

  const startEditing = (note: AssumptionNote) => {
    setEditingNoteId(note.id)
    setEditingContent(note.content)
  }

  const cancelEditing = () => {
    setEditingNoteId(null)
    setEditingContent('')
  }

  const handleSaveEdit = async () => {
    if (!editingNoteId || !canSaveEdit) {
      return
    }

    await updateNote({
      variables: {
        id: editingNoteId,
        input: {
          content: editingContent.trim(),
        },
      },
    })

    cancelEditing()
  }

  const handleDelete = async (noteId: string) => {
    await deleteNote({
      variables: {
        id: noteId,
      },
    })
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Notes for: ${assumption.description}`}
      maxWidth="sm"
      hideActions
      contentSx={{ pb: 3 }}
    >
      <>
        <ErrorAlert
          error={createError}
          label="Couldn't add the note"
          action="save"
          sx={{ mb: 1 }}
        />
        <ErrorAlert
          error={updateError}
          label="Couldn't update the note"
          action="save"
          sx={{ mb: 1 }}
        />
        <ErrorAlert
          error={deleteError}
          label="Couldn't delete the note"
          action="delete"
          sx={{ mb: 1 }}
        />
        <Stack spacing={1} sx={{ mb: 2 }}>
          {assumption.notes.length === 0 && (
            <Typography variant="body2" color="text.secondary">
              No notes yet.
            </Typography>
          )}
          {assumption.notes.map((note) => (
            <Box key={note.id} sx={noteSx}>
              {editingNoteId === note.id ? (
                <Stack spacing={1}>
                  <TextField
                    label="Edit note"
                    value={editingContent}
                    onChange={(event) => setEditingContent(event.target.value)}
                    multiline
                    minRows={2}
                    fullWidth
                    size="small"
                  />
                  <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
                    <Button
                      size="small"
                      color="inherit"
                      onClick={cancelEditing}
                      disabled={updatingNote}
                    >
                      Cancel
                    </Button>
                    <Button
                      size="small"
                      variant="contained"
                      onClick={handleSaveEdit}
                      disabled={!canSaveEdit}
                    >
                      Save
                    </Button>
                  </Stack>
                </Stack>
              ) : (
                <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                      {note.content}
                    </Typography>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ display: 'block', mt: 0.5 }}
                    >
                      Created:{' '}
                      {new Date(note.createdAt).toLocaleString(undefined, DATE_TIME_FORMAT)}
                      {note.updatedAt && note.updatedAt !== note.createdAt && (
                        <>
                          {' '}
                          &middot; Edited:{' '}
                          {new Date(note.updatedAt).toLocaleString(undefined, DATE_TIME_FORMAT)}
                        </>
                      )}
                    </Typography>
                  </Box>
                  <Stack direction="row" sx={{ color: 'text.secondary', mr: -0.5, mt: -0.25 }}>
                    <IconButton
                      aria-label="Edit note"
                      size="small"
                      onClick={() => startEditing(note)}
                      disabled={deletingNote}
                    >
                      <EditOutlinedIcon sx={{ fontSize: 16 }} />
                    </IconButton>
                    <IconButton
                      aria-label="Delete note"
                      size="small"
                      onClick={() => handleDelete(note.id)}
                      disabled={deletingNote}
                    >
                      <DeleteOutlineIcon sx={{ fontSize: 16 }} />
                    </IconButton>
                  </Stack>
                </Stack>
              )}
            </Box>
          ))}
        </Stack>
        <Stack spacing={1} sx={{ alignItems: 'flex-end', pt: 0.75 }}>
          <TextField
            label="Add note"
            value={noteContent}
            onChange={(event) => setNoteContent(event.target.value)}
            multiline
            minRows={2}
            fullWidth
            size="small"
          />
          <Button
            size="small"
            variant="contained"
            onClick={handleAddNote}
            disabled={!canSubmitNote}
          >
            Add Note
          </Button>
        </Stack>
      </>
    </Dialog>
  )
}

export default AssumptionNotes
