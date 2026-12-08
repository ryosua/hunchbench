import { gql, type ApolloCache } from '@apollo/client'
import { GET_CANVAS_DATA, GET_TEST_CARDS_DATA } from './queries'

export const CREATE_IDEA = gql`
  mutation CreateIdea($input: CreateIdeaInput!) {
    createIdea(input: $input) {
      id
      name
      description
      canvas {
        id
      }
    }
  }
`

export const UPDATE_IDEA = gql`
  mutation UpdateIdea($id: ID!, $input: UpdateIdeaInput!) {
    updateIdea(id: $id, input: $input) {
      id
      name
      description
    }
  }
`

export const DELETE_IDEA = gql`
  mutation DeleteIdea($id: ID!) {
    deleteIdea(id: $id) {
      id
    }
  }
`

export const SET_DEFAULT_IDEA = gql`
  mutation SetDefaultIdea($id: ID!) {
    setDefaultIdea(id: $id) {
      id
      isDefault
    }
  }
`

export const CREATE_ASSUMPTION = gql`
  mutation CreateAssumption($input: CreateAssumptionInput!) {
    createAssumption(input: $input) {
      # Return the fields needed to update the cache or UI
      id
      description
      status
      position
      canvasSectionId
      testCards {
        id
      }
    }
  }
`

export const REORDER_ASSUMPTIONS = gql`
  mutation ReorderAssumptions($input: ReorderAssumptionsInput!) {
    reorderAssumptions(input: $input) {
      id
      description
      status
      position
      canvasSectionId
    }
  }
`

export const DELETE_ASSUMPTION = gql`
  mutation DeleteAssumption($id: ID!) {
    deleteAssumption(id: $id) {
      id # Return ID of deleted item for cache updates/refetch confirmation
    }
  }
`

export const UPDATE_ASSUMPTION = gql`
  mutation UpdateAssumption($id: ID!, $input: UpdateAssumptionInput!) {
    updateAssumption(id: $id, input: $input) {
      id
      description
      status
      position
      canvasSectionId
      testCards {
        id
      }
    }
  }
`

export const CREATE_ASSUMPTION_OPTIONS = {
  refetchQueries: [{ query: GET_CANVAS_DATA, variables: { id: 'default-canvas' } }],
}

export const CREATE_TEST_CARD = gql`
  mutation CreateTestCard($input: CreateTestCardInput!) {
    createTestCard(input: $input) {
      id
      description
      successCriteria
      results
      learning
      status # Assuming status is set on creation or has a default
      position
      assumptionId
    }
  }
`

export const UPDATE_TEST_CARD = gql`
  mutation UpdateTestCard($id: ID!, $input: UpdateTestCardInput!) {
    updateTestCard(id: $id, input: $input) {
      id
      description
      successCriteria
      results
      learning
      status # Include status if it can be updated
      position
      assumptionId
    }
  }
`

export const DELETE_TEST_CARD = gql`
  mutation DeleteTestCard($id: ID!) {
    deleteTestCard(id: $id) {
      id # Return ID for cache updates
    }
  }
`

export const REORDER_TEST_CARDS = gql`
  mutation ReorderTestCards($input: ReorderTestCardsInput!) {
    reorderTestCards(input: $input) {
      id
      status
      position
    }
  }
`

export const CREATE_ASSUMPTION_NOTE = gql`
  mutation CreateAssumptionNote($input: CreateAssumptionNoteInput!) {
    createAssumptionNote(input: $input) {
      id
      content
      createdAt
      updatedAt
      assumptionId
    }
  }
`

export const UPDATE_ASSUMPTION_NOTE = gql`
  mutation UpdateAssumptionNote($id: ID!, $input: UpdateAssumptionNoteInput!) {
    updateAssumptionNote(id: $id, input: $input) {
      id
      content
      createdAt
      updatedAt
      assumptionId
    }
  }
`

export const DELETE_ASSUMPTION_NOTE = gql`
  mutation DeleteAssumptionNote($id: ID!) {
    deleteAssumptionNote(id: $id) {
      id
      assumptionId
    }
  }
`

export const getAssumptionNoteRefetchOptions = (canvasId = 'default-canvas') => ({
  refetchQueries: [{ query: GET_CANVAS_DATA, variables: { id: canvasId } }],
})

const FACT_FIELDS = `
  id
  text
  supports
  sources
  createdAt
  updatedAt
  assumptionId
`

export const CREATE_FACT = gql`
  mutation CreateFact($input: CreateFactInput!) {
    createFact(input: $input) {
      ${FACT_FIELDS}
    }
  }
`

export const UPDATE_FACT = gql`
  mutation UpdateFact($id: ID!, $input: UpdateFactInput!) {
    updateFact(id: $id, input: $input) {
      ${FACT_FIELDS}
    }
  }
`

export const DELETE_FACT = gql`
  mutation DeleteFact($id: ID!) {
    deleteFact(id: $id) {
      id
      assumptionId
    }
  }
`

export const getFactRefetchOptions = (canvasId: string) => ({
  refetchQueries: [{ query: GET_CANVAS_DATA, variables: { id: canvasId } }],
})

export const CREATE_TEST_CARD_NOTE = gql`
  mutation CreateTestCardNote($input: CreateTestCardNoteInput!) {
    createTestCardNote(input: $input) {
      id
      content
      createdAt
      updatedAt
      testCardId
    }
  }
`

export const UPDATE_TEST_CARD_NOTE = gql`
  mutation UpdateTestCardNote($id: ID!, $input: UpdateTestCardNoteInput!) {
    updateTestCardNote(id: $id, input: $input) {
      id
      content
      createdAt
      updatedAt
      testCardId
    }
  }
`

export const DELETE_TEST_CARD_NOTE = gql`
  mutation DeleteTestCardNote($id: ID!) {
    deleteTestCardNote(id: $id) {
      id
      testCardId
    }
  }
`

export const getTestCardsVariables = (
  assumptionId?: string | null,
  canvasId = 'default-canvas'
) => ({
  assumptionId: assumptionId || null,
  includeAssumption: !!assumptionId,
  canvasId,
})

const testCardsFieldArgs = (storeFieldName: string) => {
  try {
    return JSON.parse(storeFieldName.slice(storeFieldName.indexOf('(') + 1, -1)) as {
      assumptionId?: string | null
      canvasId?: string
    }
  } catch {
    return {}
  }
}

export const evictStaleTestCardLists =
  (canvasId: string, ...keepAssumptionIds: (string | null | undefined)[]) =>
  (cache: ApolloCache) => {
    const kept = new Set(keepAssumptionIds.map((id) => id || null))
    cache.modify({
      fields: {
        testCards: (existing, { storeFieldName, DELETE }) => {
          const args = testCardsFieldArgs(storeFieldName)
          if (args.canvasId !== canvasId) return existing
          return kept.has(args.assumptionId ?? null) ? existing : DELETE
        },
      },
    })
  }

export const getTestCardRefetchOptions = (
  assumptionId?: string | null,
  canvasId = 'default-canvas'
) => ({
  refetchQueries: [
    { query: GET_CANVAS_DATA, variables: { id: canvasId } },
    { query: GET_TEST_CARDS_DATA, variables: getTestCardsVariables(assumptionId, canvasId) },
  ],
  update: evictStaleTestCardLists(canvasId, assumptionId),
})

export const DELETE_ASSUMPTION_OPTIONS = {
  refetchQueries: [
    { query: GET_CANVAS_DATA, variables: { id: 'default-canvas' } },
    {
      query: GET_TEST_CARDS_DATA,
      variables: { assumptionId: null, includeAssumption: false, canvasId: 'default-canvas' },
    }, // Refetch the general test card list
  ],
}
