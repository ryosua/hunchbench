import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation } from '@apollo/client/react'
import { Alert, Button, Snackbar } from '@mui/material'
import {
  ADD_FIVE_PM_ANSWERS_TO_CANVAS,
  type AddFivePmAnswersToCanvasResult,
} from '../../graphql/fivePm'
import { GET_CANVAS_DATA } from '../../graphql/queries'
import { ideaPath } from '../../routing/paths'
import { toUserMessage } from 'domains/core/errors/userMessage'

type AddToCanvasButtonProps = {
  ideaId: string
  canvasId: string
  disabled: boolean
}

type Result = AddFivePmAnswersToCanvasResult['addFivePmAnswersToCanvas']

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

const resultMessage = ({ addedCount, skippedCount }: Result) => {
  const skipped = skippedCount ? ` Skipped ${skippedCount} already on the canvas.` : ''
  return addedCount
    ? `Added ${plural(addedCount, 'assumption')} to the canvas.${skipped}`
    : `Nothing new to add.${skipped}`
}

const AddToCanvasButton = ({ ideaId, canvasId, disabled }: AddToCanvasButtonProps) => {
  const [result, setResult] = useState<Result | null>(null)
  const [addToCanvas, { loading, error, reset }] = useMutation<AddFivePmAnswersToCanvasResult>(
    ADD_FIVE_PM_ANSWERS_TO_CANVAS,
    { refetchQueries: [{ query: GET_CANVAS_DATA, variables: { id: canvasId } }] }
  )

  const handleClick = async () => {
    try {
      const response = await addToCanvas({ variables: { ideaId } })
      setResult(response.data?.addFivePmAnswersToCanvas ?? null)
    } catch (err) {
      console.error(err)
    }
  }

  const handleClose = () => {
    setResult(null)
    reset()
  }

  return (
    <>
      <Button variant="outlined" onClick={handleClick} disabled={disabled || loading}>
        {loading ? 'Adding…' : 'Add to Canvas'}
      </Button>
      <Snackbar
        open={Boolean(result || error)}
        onClose={handleClose}
        autoHideDuration={8000}
        sx={{ bottom: { xs: 96, sm: 88 } }}
      >
        <Alert
          severity={error ? 'error' : 'success'}
          variant="filled"
          onClose={handleClose}
          action={
            result?.addedCount ? (
              <Button color="inherit" size="small" component={Link} to={ideaPath(ideaId)}>
                View Canvas
              </Button>
            ) : undefined
          }
        >
          {error
            ? `Couldn't add to the canvas. ${toUserMessage(error).message}`
            : result && resultMessage(result)}
        </Alert>
      </Snackbar>
    </>
  )
}

export default AddToCanvasButton
