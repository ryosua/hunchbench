import { useState } from 'react'
import { useMutation } from '@apollo/client/react'
import { Box, Button, Paper, Stack, Typography } from '@mui/material'
import {
  SAVE_FIVE_PM_ANSWERS,
  type FivePmFramework,
  type FivePmQuestion,
} from '../../graphql/fivePm'
import FivePmQuestionField from './FivePmQuestionField'
import { isInvalidDollars, withCalculatedArpa } from './pricing'
import UnsavedChangesGuard from '../../domains/core/components/UnsavedChangesGuard'
import AddToCanvasButton from './AddToCanvasButton'
import ErrorAlert from 'domains/core/components/ErrorAlert'

type Answers = Record<string, string>

type FivePmFormProps = {
  framework: FivePmFramework
  canvasId: string
}

const toAnswers = (framework: FivePmFramework): Answers =>
  Object.fromEntries(framework.answers.map(({ questionId, answer }) => [questionId, answer]))

const answerFor = (answers: Answers, questionId: string) => (answers[questionId] ?? '').trim()

const isVisible = ({ showWhen }: FivePmQuestion, answers: Answers) =>
  !showWhen || showWhen.values.includes(answers[showWhen.questionId] ?? '')

const SAVED_FORMAT: Intl.DateTimeFormatOptions = {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
}

const FivePmForm = ({ framework, canvasId }: FivePmFormProps) => {
  const questions = framework.sections.flatMap((section) => section.questions)
  const questionIds = questions.map(({ id }) => id)
  const saved = toAnswers(framework)
  const [draft, setDraft] = useState<Answers>(saved)
  const [saveAnswers, { loading: saving, error: saveError }] = useMutation(SAVE_FIVE_PM_ANSWERS)

  const answers = withCalculatedArpa(draft)
  const visibleQuestions = questions.filter((question) => isVisible(question, answers))
  const isDirty = questionIds.some((id) => answerFor(answers, id) !== answerFor(saved, id))
  const hasInvalidAnswers = visibleQuestions.some((question) => isInvalidDollars(question, answers))
  const hasCanvasAnswers = questions.some(
    ({ id, canvasSection }) => canvasSection && answerFor(saved, id)
  )
  const answeredCount = visibleQuestions.filter(({ id }) => answerFor(answers, id)).length

  const handleChange = (questionId: string, value: string) =>
    setDraft((current) => ({ ...current, [questionId]: value }))

  const handleSave = async () => {
    try {
      await saveAnswers({
        variables: {
          ideaId: framework.ideaId,
          answers: questionIds.map((questionId) => ({
            questionId,
            answer: answerFor(answers, questionId),
          })),
        },
      })
    } catch (err) {
      console.error(err)
    }
  }

  const status = isDirty
    ? 'Unsaved changes'
    : framework.updatedAt
      ? `Saved ${new Date(framework.updatedAt).toLocaleString(undefined, SAVED_FORMAT)}`
      : 'Not saved yet'

  return (
    <Stack spacing={2}>
      <UnsavedChangesGuard when={isDirty} />
      {framework.sections.map((section, index) => (
        <Paper
          key={section.id}
          variant="outlined"
          component="section"
          aria-labelledby={`five-pm-${section.id}`}
          sx={{ p: { xs: 2, md: 2.5 }, borderRadius: '12px' }}
        >
          <Typography id={`five-pm-${section.id}`} variant="h6" component="h3">
            {`${index + 1}. ${section.title}`}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {section.summary}
          </Typography>
          <Stack spacing={2.5}>
            {section.questions
              .filter((question) => isVisible(question, answers))
              .map((question) => (
                <FivePmQuestionField
                  key={question.id}
                  question={question}
                  answers={answers}
                  onChange={(value) => handleChange(question.id, value)}
                />
              ))}
          </Stack>
        </Paper>
      ))}

      <Box
        sx={{
          position: 'sticky',
          bottom: 0,
          zIndex: 1,
          py: 1.5,
          display: 'flex',
          alignItems: 'center',
          gap: 2,
          flexWrap: 'wrap',
          borderTop: '1px solid',
          borderColor: 'divider',
          bgcolor: 'background.default',
        }}
      >
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {`${answeredCount} of ${visibleQuestions.length} answered`}
        </Typography>
        <Box sx={{ flexGrow: 1 }} />
        <Typography
          variant="body2"
          color={isDirty ? 'warning.main' : 'text.secondary'}
          role="status"
        >
          {status}
        </Typography>
        <AddToCanvasButton
          ideaId={framework.ideaId}
          canvasId={canvasId}
          disabled={isDirty || !hasCanvasAnswers}
        />
        <Button
          variant="contained"
          onClick={handleSave}
          disabled={!isDirty || saving || hasInvalidAnswers}
        >
          {saving ? 'Saving…' : 'Save Answers'}
        </Button>
      </Box>

      <ErrorAlert error={saveError} label="Couldn't save your answers" action="save" />
    </Stack>
  )
}

export default FivePmForm
