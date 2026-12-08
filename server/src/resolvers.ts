import { GraphQLError } from 'graphql'
import { prisma } from './db.js'
import { canvasSectionNames } from './sections.js'

// Define Resolvers
export const resolvers = {
  Query: {
    ideas: () => {
      return prisma.idea.findMany({ orderBy: { createdAt: 'asc' } })
    },
    idea: (_: unknown, { id }: { id: string }) => {
      return prisma.idea.findUnique({
        where: { id },
      })
    },
    // Fetch a single canvas by ID
    canvas: (_: unknown, { id }: { id: string }) => {
      return prisma.canvas.findUnique({
        where: { id },
      })
    },
    // Fetch all canvas sections for a specific canvas
    canvasSections: (_: unknown, { canvasId }: { canvasId: string }) => {
      return prisma.canvasSection.findMany({
        where: { canvasId },
      })
    },
    // Fetch a single canvas section by ID
    canvasSection: (_: unknown, { id }: { id: string }) => {
      return prisma.canvasSection.findUnique({
        where: { id },
      })
    },
    // Fetch assumptions for a specific canvas section ID
    assumptions: (_: unknown, { canvasSectionId }: { canvasSectionId: string }) => {
      return prisma.assumption.findMany({
        where: { canvasSectionId },
        orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
      })
    },
    // Fetch a single assumption by ID (optional ID)
    assumption: (_: unknown, { id }: { id?: string | null }) => {
      if (!id) {
        return null // Return null if no ID is provided
      }
      return prisma.assumption.findUnique({
        where: { id },
      })
    },
    // Fetch test cards, optionally filtered by assumption ID
    testCards: (
      _: unknown,
      { assumptionId, canvasId }: { assumptionId?: string | null; canvasId?: string | null }
    ) => {
      const where: Record<string, unknown> = {}
      if (assumptionId) {
        where.assumptionId = assumptionId
      }
      if (canvasId) {
        where.assumption = { canvasSection: { canvasId } }
      }
      return prisma.testCard.findMany({
        where,
        orderBy: [{ status: 'asc' }, { position: 'asc' }, { createdAt: 'asc' }],
      })
    },
    // Fetch a single test card by ID
    testCard: (_: unknown, { id }: { id: string }) => {
      return prisma.testCard.findUnique({
        where: { id },
      })
    },
  },

  Mutation: {
    createIdea: (_: unknown, { input }: { input: { name: string; description?: string } }) => {
      return prisma.idea.create({
        data: {
          name: input.name,
          description: input.description,
          canvas: {
            create: {
              sections: {
                create: canvasSectionNames.map((name) => ({ name, content: '' })),
              },
            },
          },
        },
      })
    },

    updateIdea: (
      _: unknown,
      { id, input }: { id: string; input: { name?: string; description?: string } }
    ) => {
      return prisma.idea.update({
        where: { id },
        data: {
          name: input.name ?? undefined,
          description: input.description ?? undefined,
        },
      })
    },

    setDefaultIdea: async (_: unknown, { id }: { id: string }) => {
      return prisma.$transaction(async (tx) => {
        await tx.idea.updateMany({
          where: { isDefault: true },
          data: { isDefault: false },
        })
        return tx.idea.update({
          where: { id },
          data: { isDefault: true },
        })
      })
    },

    deleteIdea: async (_: unknown, { id }: { id: string }) => {
      return prisma.$transaction(async (tx) => {
        const canvasSection = { canvas: { ideaId: id } }
        await tx.testCard.deleteMany({
          where: { assumption: { canvasSection } },
        })
        await tx.assumption.deleteMany({
          where: { canvasSection },
        })
        await tx.canvasSection.deleteMany({
          where: canvasSection,
        })
        return tx.idea.delete({
          where: { id },
        })
      })
    },

    // Update content of a canvas section
    updateCanvasSectionContent: async (
      _: unknown,
      { id, content }: { id: string; content: string }
    ) => {
      try {
        return await prisma.canvasSection.update({
          where: { id },
          data: { content },
        })
      } catch (error: unknown) {
        // Handle potential errors, e.g., section not found
        // Use type assertion to safely access potential 'code' property
        if (
          typeof error === 'object' &&
          error !== null &&
          (error as { code?: string }).code === 'P2025'
        ) {
          // Prisma error code for record not found
          throw new GraphQLError(`Canvas Section with ID ${id} not found.`, {
            extensions: { code: 'NOT_FOUND' },
          })
        }
        throw new GraphQLError('Failed to update canvas section.', {
          extensions: { code: 'INTERNAL_SERVER_ERROR' },
        })
      }
    },
    // Create a new assumption
    createAssumption: async (
      _: unknown,
      { input }: { input: { canvasSectionId: string; description: string } }
    ) => {
      const maxPosition = await prisma.assumption.aggregate({
        where: { canvasSectionId: input.canvasSectionId },
        _max: { position: true },
      })
      const nextPosition = maxPosition._max.position === null ? 0 : maxPosition._max.position + 1
      return prisma.assumption.create({
        data: {
          description: input.description,
          position: nextPosition,
          canvasSection: {
            connect: { id: input.canvasSectionId }, // Connect to existing section
          },
        },
      })
    },
    // Reorder assumptions within a canvas section by providing the full ordered list of IDs
    reorderAssumptions: async (
      _: unknown,
      { input }: { input: { canvasSectionId: string; assumptionIds: string[] } }
    ) => {
      const existing = await prisma.assumption.findMany({
        where: { canvasSectionId: input.canvasSectionId },
        select: { id: true },
      })

      const existingIds = new Set(existing.map((assumption) => assumption.id))
      const providedIds = new Set(input.assumptionIds)

      if (
        input.assumptionIds.length !== existing.length ||
        input.assumptionIds.some((id) => !existingIds.has(id)) ||
        existing.some((assumption) => !providedIds.has(assumption.id))
      ) {
        throw new GraphQLError('assumptionIds must match all assumptions in the canvas section.', {
          extensions: { code: 'BAD_USER_INPUT' },
        })
      }

      await prisma.$transaction(
        input.assumptionIds.map((id, index) =>
          prisma.assumption.update({
            where: { id },
            data: { position: index },
          })
        )
      )

      return prisma.assumption.findMany({
        where: { canvasSectionId: input.canvasSectionId },
        orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
      })
    },
    // Update an existing assumption
    updateAssumption: (
      _: unknown,
      { id, input }: { id: string; input: { description?: string } }
    ) => {
      return prisma.assumption.update({
        where: { id },
        data: {
          description: input.description ?? undefined, // Use ?? to avoid setting null if not provided
        },
      })
    },
    // Delete an assumption
    deleteAssumption: (_: unknown, { id }: { id: string }) => {
      // Note: Need to handle related TestCards or set up cascading deletes in Prisma schema
      // For simplicity here, we just delete the assumption. Add error handling as needed.
      return prisma.assumption.delete({
        where: { id },
      })
    },
    // Create a new test card
    createTestCard: async (
      _: unknown,
      {
        input,
      }: {
        input: {
          assumptionId: string
          description: string
          hypothesis: string
          method: string
          criteria: string
          successCriteria: string
          targetAudience?: string
          dueDate?: string
          cost?: number
          status: string // Ensure status is provided or defaulted
        }
      }
    ) => {
      const { assumptionId, ...restInput } = input
      const assumption = await prisma.assumption.findUniqueOrThrow({
        where: { id: assumptionId },
        select: { canvasSection: { select: { canvasId: true } } },
      })
      const maxPosition = await prisma.testCard.aggregate({
        where: {
          status: input.status,
          assumption: { canvasSection: { canvasId: assumption.canvasSection.canvasId } },
        },
        _max: { position: true },
      })
      const position = maxPosition._max.position === null ? 0 : maxPosition._max.position + 1

      return prisma.testCard.create({
        data: {
          ...restInput, // Spread the rest of the input fields
          cost: restInput.cost ?? undefined, // Handle optional float
          targetAudience: restInput.targetAudience ?? undefined,
          dueDate: restInput.dueDate ? new Date(restInput.dueDate) : undefined,
          position,
          assumption: {
            connect: { id: assumptionId }, // Connect to existing assumption
          },
        },
      })
    },
    // Update an existing test card
    updateTestCard: async (
      _: unknown,
      {
        id,
        input,
      }: {
        id: string
        input: {
          assumptionId?: string
          description?: string
          hypothesis?: string
          method?: string
          criteria?: string
          successCriteria?: string
          targetAudience?: string
          dueDate?: string | null
          cost?: number
          status?: string
          results?: string
          learning?: string
        }
      }
    ) => {
      const existingTestCard = await prisma.testCard.findUniqueOrThrow({
        where: { id },
        select: {
          status: true,
          assumption: { select: { canvasSection: { select: { canvasId: true } } } },
        },
      })
      const targetAssumption = input.assumptionId
        ? await prisma.assumption.findUniqueOrThrow({
            where: { id: input.assumptionId },
            select: { canvasSection: { select: { canvasId: true } } },
          })
        : existingTestCard.assumption
      const targetStatus = input.status ?? existingTestCard.status
      const changingPosition =
        targetStatus !== existingTestCard.status ||
        targetAssumption.canvasSection.canvasId !==
          existingTestCard.assumption.canvasSection.canvasId
      const maxPosition = changingPosition
        ? await prisma.testCard.aggregate({
            where: {
              status: targetStatus,
              assumption: {
                canvasSection: { canvasId: targetAssumption.canvasSection.canvasId },
              },
            },
            _max: { position: true },
          })
        : null

      return prisma.testCard.update({
        where: { id },
        data: {
          // Only include fields that are provided in the input
          description: input.description ?? undefined,
          hypothesis: input.hypothesis ?? undefined,
          method: input.method ?? undefined,
          criteria: input.criteria ?? undefined,
          successCriteria: input.successCriteria ?? undefined,
          targetAudience: input.targetAudience, // Allow null/undefined
          dueDate:
            input.dueDate === null ? null : input.dueDate ? new Date(input.dueDate) : undefined,
          cost: input.cost, // Allow null/undefined
          status: input.status ?? undefined,
          position:
            maxPosition?._max.position === null
              ? 0
              : maxPosition?._max.position !== undefined
                ? maxPosition._max.position + 1
                : undefined,
          results: input.results, // Allow null/undefined
          learning: input.learning, // Allow null/undefined
          assumption: input.assumptionId ? { connect: { id: input.assumptionId } } : undefined,
        },
      })
    },
    reorderTestCards: async (
      _: unknown,
      {
        input,
      }: {
        input: {
          canvasId: string
          status: string
          testCardIds: string[]
          assumptionId?: string | null
        }
      }
    ) => {
      const column = await prisma.testCard.findMany({
        where: {
          status: input.status,
          assumption: { canvasSection: { canvasId: input.canvasId } },
        },
        select: { id: true, assumptionId: true },
        orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
      })
      const existing = input.assumptionId
        ? column.filter((testCard) => testCard.assumptionId === input.assumptionId)
        : column
      const existingIds = new Set(existing.map((testCard) => testCard.id))
      const providedIds = new Set(input.testCardIds)

      if (
        input.testCardIds.length !== existing.length ||
        input.testCardIds.some((id) => !existingIds.has(id)) ||
        existing.some((testCard) => !providedIds.has(testCard.id))
      ) {
        throw new GraphQLError('testCardIds must match all test cards in the status column.', {
          extensions: { code: 'BAD_USER_INPUT' },
        })
      }

      const reorderedIds = [...input.testCardIds]
      const orderedIds = column.map((testCard) =>
        existingIds.has(testCard.id) ? (reorderedIds.shift() as string) : testCard.id
      )

      await prisma.$transaction(
        orderedIds.map((id, index) =>
          prisma.testCard.update({
            where: { id },
            data: { position: index },
          })
        )
      )

      return prisma.testCard.findMany({
        where: {
          status: input.status,
          assumption: { canvasSection: { canvasId: input.canvasId } },
        },
        orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
      })
    },
    // Delete a test card
    deleteTestCard: (_: unknown, { id }: { id: string }) => {
      return prisma.testCard.delete({
        where: { id },
      })
    },
    // Create an assumption note
    createAssumptionNote: (
      _: unknown,
      { input }: { input: { assumptionId: string; content: string } }
    ) => {
      return prisma.assumptionNote.create({
        data: {
          content: input.content,
          assumption: {
            connect: { id: input.assumptionId },
          },
        },
      })
    },
    // Update an assumption note
    updateAssumptionNote: (
      _: unknown,
      { id, input }: { id: string; input: { content?: string } }
    ) => {
      return prisma.assumptionNote.update({
        where: { id },
        data: {
          content: input.content ?? undefined,
        },
      })
    },
    // Delete an assumption note
    deleteAssumptionNote: (_: unknown, { id }: { id: string }) => {
      return prisma.assumptionNote.delete({
        where: { id },
      })
    },
    createFact: (
      _: unknown,
      {
        input,
      }: {
        input: { assumptionId: string; text: string; supports: boolean; sources?: string[] | null }
      }
    ) =>
      prisma.fact.create({
        data: {
          text: input.text,
          supports: input.supports,
          sources: input.sources ?? [],
          assumption: { connect: { id: input.assumptionId } },
        },
      }),
    updateFact: (
      _: unknown,
      {
        id,
        input,
      }: {
        id: string
        input: { text?: string | null; supports?: boolean | null; sources?: string[] | null }
      }
    ) =>
      prisma.fact.update({
        where: { id },
        data: {
          text: input.text ?? undefined,
          supports: input.supports ?? undefined,
          sources: input.sources ?? undefined,
        },
      }),
    deleteFact: (_: unknown, { id }: { id: string }) => prisma.fact.delete({ where: { id } }),
    // Create a test card note
    createTestCardNote: (
      _: unknown,
      { input }: { input: { testCardId: string; content: string } }
    ) => {
      return prisma.testCardNote.create({
        data: {
          content: input.content,
          testCard: {
            connect: { id: input.testCardId },
          },
        },
      })
    },
    // Update a test card note
    updateTestCardNote: (
      _: unknown,
      { id, input }: { id: string; input: { content?: string } }
    ) => {
      return prisma.testCardNote.update({
        where: { id },
        data: {
          content: input.content ?? undefined,
        },
      })
    },
    // Delete a test card note
    deleteTestCardNote: (_: unknown, { id }: { id: string }) => {
      return prisma.testCardNote.delete({
        where: { id },
      })
    },
  },

  // --- Nested Resolvers for Relations ---

  Idea: {
    assumptionCount: (parent: { id: string }) =>
      prisma.assumption.count({ where: { canvasSection: { canvas: { ideaId: parent.id } } } }),
    canvas: (parent: { id: string }) => {
      return prisma.canvas.findUnique({
        where: { ideaId: parent.id },
      })
    },
    createdAt: (parent: { createdAt: Date }) => parent.createdAt.toISOString(),
    updatedAt: (parent: { updatedAt: Date }) => parent.updatedAt.toISOString(),
  },

  Canvas: {
    idea: (parent: { ideaId: string }) => {
      return prisma.idea.findUnique({
        where: { id: parent.ideaId },
      })
    },
    // Resolve the 'sections' field for a Canvas
    sections: (parent: { id: string }) => {
      return prisma.canvasSection.findMany({
        where: { canvasId: parent.id },
      })
    },
    // Convert DateTime to ISO String for GraphQL
    createdAt: (parent: { createdAt: Date }) => parent.createdAt.toISOString(),
    updatedAt: (parent: { updatedAt: Date }) => parent.updatedAt.toISOString(),
  },

  CanvasSection: {
    // Resolve the 'canvas' field for a CanvasSection
    canvas: (parent: { canvasId: string }) => {
      return prisma.canvas.findUnique({
        where: { id: parent.canvasId },
      })
    },
    // Resolve the 'assumptions' field for a CanvasSection
    assumptions: (parent: { id: string }) => {
      return prisma.assumption.findMany({
        where: { canvasSectionId: parent.id },
        orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
      })
    },
    // Convert DateTime to ISO String for GraphQL
    createdAt: (parent: { createdAt: Date }) => parent.createdAt.toISOString(),
    updatedAt: (parent: { updatedAt: Date }) => parent.updatedAt.toISOString(),
  },

  Assumption: {
    status: async (parent: { id: string }) => {
      const [testCards, facts] = await Promise.all([
        prisma.testCard.findMany({
          where: { assumptionId: parent.id },
          select: { status: true },
        }),
        prisma.fact.findMany({
          where: { assumptionId: parent.id },
          select: { supports: true },
        }),
      ])
      const counts = {
        validated:
          testCards.filter(({ status }) => status === 'validated').length +
          facts.filter(({ supports }) => supports).length,
        invalidated:
          testCards.filter(({ status }) => status === 'invalidated').length +
          facts.filter(({ supports }) => !supports).length,
        inconclusive: testCards.filter(({ status }) => status === 'inconclusive').length,
      }

      if (counts.validated === 0 && counts.invalidated === 0 && counts.inconclusive === 0) {
        return 'NoEvidence'
      }
      if (counts.validated > counts.invalidated && counts.validated > counts.inconclusive) {
        return 'EvidenceSupporting'
      }
      if (counts.invalidated > counts.validated && counts.invalidated > counts.inconclusive) {
        return 'EvidenceRefuting'
      }
      return 'EvidenceContradicting'
    },
    // Resolve the 'canvasSection' field for an Assumption
    canvasSection: (parent: { canvasSectionId: string }) => {
      return prisma.canvasSection.findUnique({
        where: { id: parent.canvasSectionId },
      })
    },
    // Resolve the 'testCards' field for an Assumption
    testCards: (parent: { id: string }) => {
      return prisma.testCard.findMany({
        where: { assumptionId: parent.id },
      })
    },
    // Resolve the 'notes' field for an Assumption
    notes: (parent: { id: string }) => {
      return prisma.assumptionNote.findMany({
        where: { assumptionId: parent.id },
        orderBy: { createdAt: 'desc' },
      })
    },
    facts: (parent: { id: string }) =>
      prisma.fact.findMany({
        where: { assumptionId: parent.id },
        orderBy: { createdAt: 'asc' },
      }),
    // Convert DateTime to ISO String for GraphQL
    createdAt: (parent: { createdAt: Date }) => parent.createdAt.toISOString(),
    updatedAt: (parent: { updatedAt: Date }) => parent.updatedAt.toISOString(),
  },

  Fact: {
    assumption: (parent: { assumptionId: string }) =>
      prisma.assumption.findUnique({
        where: { id: parent.assumptionId },
      }),
    sources: (parent: { sources: unknown }) =>
      Array.isArray(parent.sources) ? parent.sources.map(String) : [],
    createdAt: (parent: { createdAt: Date }) => parent.createdAt.toISOString(),
    updatedAt: (parent: { updatedAt: Date }) => parent.updatedAt.toISOString(),
  },

  AssumptionNote: {
    assumption: (parent: { assumptionId: string }) => {
      return prisma.assumption.findUnique({
        where: { id: parent.assumptionId },
      })
    },
    createdAt: (parent: { createdAt: Date }) => parent.createdAt.toISOString(),
    updatedAt: (parent: { updatedAt: Date }) => parent.updatedAt.toISOString(),
  },

  TestCard: {
    evidence: (parent: { id: string }) =>
      prisma.evidence.findMany({
        where: { testCardId: parent.id },
        orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
      }),
    // Resolve the 'assumption' field for a TestCard
    assumption: (parent: { assumptionId: string }) => {
      return prisma.assumption.findUnique({
        where: { id: parent.assumptionId },
      })
    },
    notes: (parent: { id: string }) => {
      return prisma.testCardNote.findMany({
        where: { testCardId: parent.id },
        orderBy: { createdAt: 'desc' },
      })
    },
    // Convert DateTime/Date to ISO String for GraphQL
    dueDate: (parent: { dueDate: Date | null }) =>
      parent.dueDate ? parent.dueDate.toISOString().split('T')[0] : null,
    createdAt: (parent: { createdAt: Date }) => parent.createdAt.toISOString(),
    updatedAt: (parent: { updatedAt: Date }) => parent.updatedAt.toISOString(),
  },

  TestCardNote: {
    testCard: (parent: { testCardId: string }) => {
      return prisma.testCard.findUnique({
        where: { id: parent.testCardId },
      })
    },
    createdAt: (parent: { createdAt: Date }) => parent.createdAt.toISOString(),
    updatedAt: (parent: { updatedAt: Date }) => parent.updatedAt.toISOString(),
  },
}
