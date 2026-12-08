import { gql } from '@apollo/client'

export type FivePmAnswer = {
  __typename?: 'FivePmAnswer'
  questionId: string
  answer: string
}

export type FivePmQuestion = {
  __typename?: 'FivePmQuestion'
  id: string
  prompt: string
  hint: string
  kind: 'text' | 'select' | 'dollars' | 'arpa'
  options: { value: string; label: string }[] | null
  showWhen: { questionId: string; values: string[] } | null
  canvasSection: string | null
}

export type FivePmSection = {
  __typename?: 'FivePmSection'
  id: string
  title: string
  summary: string
  questions: FivePmQuestion[]
}

export type FivePmFramework = {
  __typename?: 'FivePmFramework'
  id: string
  ideaId: string
  sections: FivePmSection[]
  answers: FivePmAnswer[]
  updatedAt: string | null
}

export type GetFivePmFrameworkQueryResult = {
  fivePmFramework: FivePmFramework
}

const FIVE_PM_FIELDS = `
  id
  ideaId
  sections {
    id
    title
    summary
    questions {
      id
      prompt
      hint
      kind
      options {
        value
        label
      }
      showWhen {
        questionId
        values
      }
      canvasSection
    }
  }
  answers {
    questionId
    answer
  }
  updatedAt
`

export const GET_FIVE_PM_FRAMEWORK = gql`
  query GetFivePmFramework($ideaId: ID!) {
    fivePmFramework(ideaId: $ideaId) {
      ${FIVE_PM_FIELDS}
    }
  }
`

export const SAVE_FIVE_PM_ANSWERS = gql`
  mutation SaveFivePmAnswers($ideaId: ID!, $answers: [FivePmAnswerInput!]!) {
    saveFivePmAnswers(ideaId: $ideaId, answers: $answers) {
      ${FIVE_PM_FIELDS}
    }
  }
`

export type AddFivePmAnswersToCanvasResult = {
  addFivePmAnswersToCanvas: { addedCount: number; skippedCount: number }
}

export const ADD_FIVE_PM_ANSWERS_TO_CANVAS = gql`
  mutation AddFivePmAnswersToCanvas($ideaId: ID!) {
    addFivePmAnswersToCanvas(ideaId: $ideaId) {
      addedCount
      skippedCount
    }
  }
`
