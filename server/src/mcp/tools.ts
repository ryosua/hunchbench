import { analyticsTools } from './analyticsTools.js'
import { fivePmTools } from './fivePmTools.js'
import { canvasSectionNames } from '../sections.js'
import type { GraphQLExecutor } from './executor.js'

export type JsonSchema = {
  type: 'object'
  properties: Record<string, unknown>
  required?: string[]
  additionalProperties: false
}

export type ToolKind = 'read' | 'write'

export type CanvasTool = {
  name: string
  description: string
  kind: ToolKind
  inputSchema: JsonSchema
  execute: (input: Record<string, unknown>, executor: GraphQLExecutor) => Promise<unknown>
}

export const testCardStatuses = [
  'defined',
  'testing',
  'validated',
  'inconclusive',
  'invalidated',
] as const

const str = (description: string) => ({ type: 'string', description })

const sectionNameProperty = {
  type: 'string',
  enum: [...canvasSectionNames],
  description: 'Name of the lean canvas section',
}

const CANVAS_SECTIONS_QUERY = `
  query CanvasSections($canvasId: ID!) {
    canvasSections(canvasId: $canvasId) {
      id
      name
    }
  }
`

const resolveSectionId = async (
  executor: GraphQLExecutor,
  canvasId: string,
  sectionName: string
) => {
  const data = (await executor(CANVAS_SECTIONS_QUERY, { canvasId })) as {
    canvasSections: { id: string; name: string }[]
  }
  const section = data.canvasSections.find((candidate) => candidate.name === sectionName)

  if (!section) {
    const available = data.canvasSections.map((candidate) => candidate.name).join(', ')
    throw new Error(
      `Canvas ${canvasId} has no section named "${sectionName}". Available sections: ${available}`
    )
  }

  return section.id
}

const listIdeas: CanvasTool = {
  name: 'list_ideas',
  description:
    'List every idea with its id, name, description and the id of its lean canvas. Use the idea id with the data source, dashboard and 5 PM framework tools, and the canvas id with the canvas, test card, active test and key metric tools.',
  kind: 'read',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  execute: (_input, executor) =>
    executor(`
      query Ideas {
        ideas { id name description isDefault canvas { id } }
      }
    `),
}

const getCanvas: CanvasTool = {
  name: 'get_canvas',
  description:
    'Read the lean canvas of an idea in full: the idea it belongs to, its sections, the assumptions in each section with their notes (newest first), their facts (sourced evidence that supports or contradicts the assumption), a summary of the test cards attached to each assumption, and for Key Metrics assumptions the live metric they are tied to (metric is null for a manual key metric). Use get_key_metrics for the current values.',
  kind: 'read',
  inputSchema: {
    type: 'object',
    properties: { canvasId: str('The canvas id') },
    required: ['canvasId'],
    additionalProperties: false,
  },
  execute: (input, executor) =>
    executor(
      `
      query Canvas($id: ID!) {
        canvas(id: $id) {
          id
          idea { id name description }
          sections {
            id
            name
            content
            assumptions {
              id
              description
              status
              position
              notes { content createdAt }
              facts { id text supports sources }
              testCards { id description status }
              metric {
                connectionId
                connection { name providerLabel }
                query { metrics filters { field operator values } }
                aggregation
                rangeDays
              }
            }
          }
        }
      }
    `,
      { id: input.canvasId }
    ),
}

const getTestCards: CanvasTool = {
  name: 'get_test_cards',
  description:
    'Read test cards for a canvas in full detail, including their notes (newest first), optionally narrowed to a single assumption. Notes are where the user records progress, results and learnings for a test.',
  kind: 'read',
  inputSchema: {
    type: 'object',
    properties: {
      canvasId: str('The canvas id'),
      assumptionId: str('Optional assumption id to filter by'),
    },
    required: ['canvasId'],
    additionalProperties: false,
  },
  execute: (input, executor) =>
    executor(
      `
      query TestCards($canvasId: ID!, $assumptionId: ID) {
        testCards(canvasId: $canvasId, assumptionId: $assumptionId) {
          id
          description
          hypothesis
          method
          criteria
          successCriteria
          targetAudience
          dueDate
          cost
          status
          assumptionId
          notes { content createdAt }
          evidence { id type title }
        }
      }
    `,
      { canvasId: input.canvasId, assumptionId: input.assumptionId ?? null }
    ),
}

const createIdea: CanvasTool = {
  name: 'create_idea',
  description:
    'Create a new idea. This also creates its lean canvas with all nine standard sections, so the canvas is immediately usable. Returns the idea with its canvas id.',
  kind: 'write',
  inputSchema: {
    type: 'object',
    properties: {
      name: str('Name of the new idea'),
      description: str('Optional short description of the idea'),
    },
    required: ['name'],
    additionalProperties: false,
  },
  execute: (input, executor) =>
    executor(
      `
      mutation CreateIdea($input: CreateIdeaInput!) {
        createIdea(input: $input) { id name description canvas { id } }
      }
    `,
      { input: { name: input.name, description: input.description ?? null } }
    ),
}

const updateIdea: CanvasTool = {
  name: 'update_idea',
  description: 'Rename an idea or change its description.',
  kind: 'write',
  inputSchema: {
    type: 'object',
    properties: {
      ideaId: str('The idea id'),
      name: str('New name'),
      description: str('New description'),
    },
    required: ['ideaId'],
    additionalProperties: false,
  },
  execute: (input, executor) =>
    executor(
      `
      mutation UpdateIdea($id: ID!, $input: UpdateIdeaInput!) {
        updateIdea(id: $id, input: $input) { id name description }
      }
    `,
      {
        id: input.ideaId,
        input: { name: input.name ?? null, description: input.description ?? null },
      }
    ),
}

const updateSectionContent: CanvasTool = {
  name: 'update_section_content',
  description:
    'Replace the free text content of one section of a canvas. Sections are addressed by name.',
  kind: 'write',
  inputSchema: {
    type: 'object',
    properties: {
      canvasId: str('The canvas id'),
      sectionName: sectionNameProperty,
      content: str('The new content for the section'),
    },
    required: ['canvasId', 'sectionName', 'content'],
    additionalProperties: false,
  },
  execute: async (input, executor) => {
    const id = await resolveSectionId(executor, String(input.canvasId), String(input.sectionName))
    return executor(
      `
        mutation UpdateCanvasSectionContent($id: ID!, $content: String!) {
          updateCanvasSectionContent(id: $id, content: $content) { id name content }
        }
      `,
      { id, content: input.content }
    )
  },
}

const createAssumption: CanvasTool = {
  name: 'create_assumption',
  description:
    'Add an assumption to a section of a canvas. Keep it short — a word or a phrase, matching the style of the assumptions already in the canvas. The specifics belong in the test cards attached to it.',
  kind: 'write',
  inputSchema: {
    type: 'object',
    properties: {
      canvasId: str('The canvas id'),
      sectionName: sectionNameProperty,
      description: str('The assumption, stated so it could be proven false'),
    },
    required: ['canvasId', 'sectionName', 'description'],
    additionalProperties: false,
  },
  execute: async (input, executor) => {
    const canvasSectionId = await resolveSectionId(
      executor,
      String(input.canvasId),
      String(input.sectionName)
    )
    return executor(
      `
        mutation CreateAssumption($input: CreateAssumptionInput!) {
          createAssumption(input: $input) { id description position canvasSectionId }
        }
      `,
      { input: { canvasSectionId, description: input.description } }
    )
  },
}

const updateAssumption: CanvasTool = {
  name: 'update_assumption',
  description:
    'Reword an existing assumption. Only use this when the user explicitly asks for the wording to change. Assumptions are meant to be short labels; do not expand one into a sentence to make it more specific.',
  kind: 'write',
  inputSchema: {
    type: 'object',
    properties: {
      assumptionId: str('The assumption id'),
      description: str('The new wording'),
    },
    required: ['assumptionId', 'description'],
    additionalProperties: false,
  },
  execute: (input, executor) =>
    executor(
      `
      mutation UpdateAssumption($id: ID!, $input: UpdateAssumptionInput!) {
        updateAssumption(id: $id, input: $input) { id description }
      }
    `,
      { id: input.assumptionId, input: { description: input.description } }
    ),
}

const deleteAssumption: CanvasTool = {
  name: 'delete_assumption',
  description: 'Delete an assumption. Its test cards are deleted with it.',
  kind: 'write',
  inputSchema: {
    type: 'object',
    properties: { assumptionId: str('The assumption id') },
    required: ['assumptionId'],
    additionalProperties: false,
  },
  execute: (input, executor) =>
    executor(
      `
      mutation DeleteAssumption($id: ID!) {
        deleteAssumption(id: $id) { id description }
      }
    `,
      { id: input.assumptionId }
    ),
}

const reorderAssumptions: CanvasTool = {
  name: 'reorder_assumptions',
  description:
    'Reorder the assumptions in one section. You must supply every assumption id in that section, in the order you want them.',
  kind: 'write',
  inputSchema: {
    type: 'object',
    properties: {
      canvasId: str('The canvas id'),
      sectionName: sectionNameProperty,
      assumptionIds: {
        type: 'array',
        items: { type: 'string' },
        description: 'Every assumption id in the section, in the desired order',
      },
    },
    required: ['canvasId', 'sectionName', 'assumptionIds'],
    additionalProperties: false,
  },
  execute: async (input, executor) => {
    const canvasSectionId = await resolveSectionId(
      executor,
      String(input.canvasId),
      String(input.sectionName)
    )
    return executor(
      `
        mutation ReorderAssumptions($input: ReorderAssumptionsInput!) {
          reorderAssumptions(input: $input) { id description position }
        }
      `,
      { input: { canvasSectionId, assumptionIds: input.assumptionIds } }
    )
  },
}

const createTestCard: CanvasTool = {
  name: 'create_test_card',
  description:
    'Create a test card that tests one assumption. Describes what will be done, what is expected, and what would count as success. To track it with analytics, follow up with list_analytics_connections, run_analytics_query to find the right metric, preview_analytics_evidence, then add_analytics_evidence using the returned id.',
  kind: 'write',
  inputSchema: {
    type: 'object',
    properties: {
      assumptionId: str('The assumption this test card tests'),
      description: str('Short name for the test'),
      hypothesis: str('What you believe will happen'),
      method: str('How the test will be run'),
      criteria: str('What will be measured'),
      successCriteria: str('The threshold that counts as success'),
      targetAudience: str('Who the test is run with'),
      dueDate: str('Optional due date in YYYY-MM-DD format'),
      cost: { type: 'number', description: 'Optional estimated cost' },
      status: {
        type: 'string',
        enum: [...testCardStatuses],
        description: 'Test card status, normally "defined" for a new card',
      },
    },
    required: [
      'assumptionId',
      'description',
      'hypothesis',
      'method',
      'criteria',
      'successCriteria',
      'status',
    ],
    additionalProperties: false,
  },
  execute: (input, executor) =>
    executor(
      `
      mutation CreateTestCard($input: CreateTestCardInput!) {
        createTestCard(input: $input) { id description status assumptionId }
      }
    `,
      {
        input: {
          assumptionId: input.assumptionId,
          description: input.description,
          hypothesis: input.hypothesis,
          method: input.method,
          criteria: input.criteria,
          successCriteria: input.successCriteria,
          targetAudience: input.targetAudience ?? null,
          dueDate: input.dueDate ?? null,
          cost: input.cost ?? null,
          status: input.status,
        },
      }
    ),
}

const updateTestCard: CanvasTool = {
  name: 'update_test_card',
  description:
    "Update a test card's fields or status. Record results and learnings with create_test_card_note instead.",
  kind: 'write',
  inputSchema: {
    type: 'object',
    properties: {
      testCardId: str('The test card id'),
      description: str('Short name for the test'),
      hypothesis: str('What you believe will happen'),
      method: str('How the test will be run'),
      criteria: str('What will be measured'),
      successCriteria: str('The threshold that counts as success'),
      targetAudience: str('Who the test is run with'),
      dueDate: str('Due date in YYYY-MM-DD format'),
      cost: { type: 'number', description: 'Estimated cost' },
      status: { type: 'string', enum: [...testCardStatuses], description: 'Test card status' },
    },
    required: ['testCardId'],
    additionalProperties: false,
  },
  execute: (input, executor) => {
    const { testCardId, ...rest } = input
    return executor(
      `
        mutation UpdateTestCard($id: ID!, $input: UpdateTestCardInput!) {
          updateTestCard(id: $id, input: $input) { id description status }
        }
      `,
      { id: testCardId, input: rest }
    )
  },
}

const deleteTestCard: CanvasTool = {
  name: 'delete_test_card',
  description: 'Delete a test card.',
  kind: 'write',
  inputSchema: {
    type: 'object',
    properties: { testCardId: str('The test card id') },
    required: ['testCardId'],
    additionalProperties: false,
  },
  execute: (input, executor) =>
    executor(
      `
      mutation DeleteTestCard($id: ID!) {
        deleteTestCard(id: $id) { id description }
      }
    `,
      { id: input.testCardId }
    ),
}

const createAssumptionNote: CanvasTool = {
  name: 'create_assumption_note',
  description: 'Attach a note to an assumption, for context or evidence that is not a test card.',
  kind: 'write',
  inputSchema: {
    type: 'object',
    properties: {
      assumptionId: str('The assumption id'),
      content: str('The note text'),
    },
    required: ['assumptionId', 'content'],
    additionalProperties: false,
  },
  execute: (input, executor) =>
    executor(
      `
      mutation CreateAssumptionNote($input: CreateAssumptionNoteInput!) {
        createAssumptionNote(input: $input) { id content assumptionId }
      }
    `,
      { input: { assumptionId: input.assumptionId, content: input.content } }
    ),
}

const createFact: CanvasTool = {
  name: 'create_fact',
  description:
    'Record a fact about an assumption: a short, sourced statement that supports or contradicts it. Facts count toward the assumption status like validated or invalidated test cards.',
  kind: 'write',
  inputSchema: {
    type: 'object',
    properties: {
      assumptionId: str('The assumption id'),
      text: str('A short statement of the fact'),
      supports: {
        type: 'boolean',
        description: 'true if the fact supports the assumption, false if it contradicts it',
      },
      sources: {
        type: 'array',
        items: { type: 'string' },
        description: 'Links that back up the fact',
      },
    },
    required: ['assumptionId', 'text', 'supports'],
    additionalProperties: false,
  },
  execute: (input, executor) =>
    executor(
      `
      mutation CreateFact($input: CreateFactInput!) {
        createFact(input: $input) { id text supports sources assumptionId }
      }
    `,
      {
        input: {
          assumptionId: input.assumptionId,
          text: input.text,
          supports: input.supports,
          sources: input.sources ?? [],
        },
      }
    ),
}

const createTestCardNote: CanvasTool = {
  name: 'create_test_card_note',
  description:
    'Attach a note to a test card, for observations, results and learnings recorded while running the test.',
  kind: 'write',
  inputSchema: {
    type: 'object',
    properties: {
      testCardId: str('The test card id'),
      content: str('The note text'),
    },
    required: ['testCardId', 'content'],
    additionalProperties: false,
  },
  execute: (input, executor) =>
    executor(
      `
      mutation CreateTestCardNote($input: CreateTestCardNoteInput!) {
        createTestCardNote(input: $input) { id content testCardId }
      }
    `,
      { input: { testCardId: input.testCardId, content: input.content } }
    ),
}

export const canvasTools: CanvasTool[] = [
  listIdeas,
  getCanvas,
  getTestCards,
  createIdea,
  updateIdea,
  updateSectionContent,
  createAssumption,
  updateAssumption,
  deleteAssumption,
  reorderAssumptions,
  createTestCard,
  updateTestCard,
  deleteTestCard,
  createAssumptionNote,
  createFact,
  createTestCardNote,
  ...analyticsTools,
  ...fivePmTools,
]

export const canvasToolsByName = new Map(canvasTools.map((tool) => [tool.name, tool]))
