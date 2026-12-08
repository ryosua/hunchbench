import { gql } from '@apollo/client'

export const GET_IDEAS = gql`
  query GetIdeas {
    ideas {
      id
      name
      description
      isDefault
      assumptionCount
      canvas {
        id
      }
    }
  }
`

export const GET_CANVAS_DATA = gql`
  query GetCanvasData($id: ID!) {
    canvas(id: $id) {
      id
      sections {
        id
        name
        content
        canvasId
        assumptions {
          id
          description
          status
          position
          testCards {
            # Fetch test card IDs to easily get the count
            id
          }
          notes {
            id
            content
            createdAt
            updatedAt
            assumptionId
          }
          facts {
            id
            text
            supports
            sources
            createdAt
            updatedAt
            assumptionId
          }
          metric {
            connectionId
            connection {
              id
              name
              provider
              providerLabel
            }
            query {
              metrics
              filters {
                field
                operator
                values
              }
            }
            aggregation
            rangeDays
          }
        }
      }
    }
  }
`

export const GET_CANVAS_SECTIONS = gql`
  query GetCanvasSections($canvasId: ID!) {
    canvasSections(canvasId: $canvasId) {
      id
      name
      content
      canvasId
      assumptions {
        id
        description
        status
        position
        testCards {
          # Fetch test card IDs to easily get the count
          id
        }
        notes {
          id
          content
          createdAt
          updatedAt
          assumptionId
        }
        facts {
          id
          text
          supports
          sources
          createdAt
          updatedAt
          assumptionId
        }
      }
    }
  }
`

export const GET_TEST_CARDS_DATA = gql`
  query GetTestCardsData($assumptionId: ID, $includeAssumption: Boolean!, $canvasId: ID!) {
    testCards(assumptionId: $assumptionId, canvasId: $canvasId) {
      id
      description
      hypothesis
      method
      criteria
      successCriteria
      targetAudience
      dueDate
      cost
      results
      learning
      status
      position
      assumptionId
      notes {
        id
        content
        createdAt
        updatedAt
        testCardId
      }
    }
    assumption(id: $assumptionId) @include(if: $includeAssumption) {
      id
      description
    }
  }
`
