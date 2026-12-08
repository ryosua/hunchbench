import { useState } from 'react'
import { useMutation } from '@apollo/client/react'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import { Alert, Box, Button, IconButton, Stack, TextField, Typography } from '@mui/material'
import type { TestCard as TestCardType, TestCardNote } from 'graphql/types'
import {
  CREATE_TEST_CARD_NOTE,
  DELETE_TEST_CARD_NOTE,
  UPDATE_TEST_CARD_NOTE,
  getTestCardRefetchOptions,
} from 'graphql/mutations'
import { fieldLabelSx, surface } from 'theme/tokens'

type TestCardNotesProps = {
  testCard: TestCardType
  canvasId?: string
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

const TestCardNotes = ({ testCard, canvasId }: TestCardNotesProps) => {
  const [noteContent, setNoteContent] = useState('')
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null)
  const [editingContent, setEditingContent] = useState('')
  const resolvedCanvasId = canvasId ?? 'default-canvas'

  const refetchOptions = getTestCardRefetchOptions(testCard.assumptionId, resolvedCanvasId)

  const [createNote, { loading: creatingNote, error: createError }] = useMutation(
    CREATE_TEST_CARD_NOTE,
    refetchOptions
  )
  const [updateNote, { loading: updatingNote, error: updateError }] = useMutation(
    UPDATE_TEST_CARD_NOTE,
    refetchOptions
  )
  const [deleteNote, { loading: deletingNote, error: deleteError }] = useMutation(
    DELETE_TEST_CARD_NOTE,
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
          testCardId: testCard.id,
          content: noteContent.trim(),
        },
      },
    })

    setNoteContent('')
  }

  const startEditing = (note: TestCardNote) => {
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
    <Box sx={{ mt: 2, pt: 1.5, borderTop: '1px solid', borderColor: 'divider' }}>
      <Typography component="h4" sx={{ ...fieldLabelSx, mb: 1 }}>
        Notes
      </Typography>
      {createError && (
        <Alert severity="error" sx={{ mb: 1 }}>
          Error creating note: {createError.message}
        </Alert>
      )}
      {updateError && (
        <Alert severity="error" sx={{ mb: 1 }}>
          Error updating note: {updateError.message}
        </Alert>
      )}
      {deleteError && (
        <Alert severity="error" sx={{ mb: 1 }}>
          Error deleting note: {deleteError.message}
        </Alert>
      )}
      <Stack spacing={1} sx={{ mb: 2 }}>
        {testCard.notes.length === 0 && (
          <Typography variant="body2" color="text.secondary">
            No notes yet.
          </Typography>
        )}
        {testCard.notes.map((note) => (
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
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                    {note.content}
                  </Typography>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ display: 'block', mt: 0.5 }}
                  >
                    Created: {new Date(note.createdAt).toLocaleString(undefined, DATE_TIME_FORMAT)}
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
      <Stack spacing={1} sx={{ alignItems: 'flex-end' }}>
        <TextField
          label="Add note"
          value={noteContent}
          onChange={(event) => setNoteContent(event.target.value)}
          multiline
          minRows={2}
          fullWidth
          size="small"
        />
        <Button size="small" variant="contained" onClick={handleAddNote} disabled={!canSubmitNote}>
          Add Note
        </Button>
      </Stack>
    </Box>
  )
}

export default TestCardNotes
