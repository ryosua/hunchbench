import { GraphQLError } from 'graphql'
import { prisma } from './db.js'
import { ARPA, FIVE_PM_QUESTION_IDS, FIVE_PM_SECTIONS, PRICING_TYPE } from './fivePmQuestions.js'
import {
  keyMetricText,
  parseDollars,
  revenueStreamText,
  withCalculatedArpa,
} from './fivePmPricing.js'

type AnswerInput = { questionId: string; answer: string }
type StoredAnswers = Record<string, string>
type FrameworkRow = { ideaId: string; answers: unknown; updatedAt: Date } | null

const userError = (message: string) =>
  new GraphQLError(message, { extensions: { code: 'BAD_USER_INPUT' } })

const storedAnswers = (row: FrameworkRow): StoredAnswers => (row?.answers ?? {}) as StoredAnswers

const QUESTIONS = FIVE_PM_SECTIONS.flatMap(({ questions }) => questions)
const questionById = new Map(QUESTIONS.map((question) => [question.id, question]))

const invalidAnswer = ({ questionId, answer }: AnswerInput) => {
  const question = questionById.get(questionId)
  const value = answer.trim()
  if (!question || !value) return null
  if (question.options && !question.options.some((option) => option.value === value)) {
    const allowed = question.options.map((option) => option.value).join(', ')
    return `${questionId} must be one of: ${allowed}`
  }
  if ((question.kind === 'dollars' || question.kind === 'arpa') && parseDollars(value) === null) {
    return `${questionId} must be a dollar amount, e.g. 49 or 8.33`
  }
  return null
}

const mergeAnswers = (current: StoredAnswers, updates: AnswerInput[]): StoredAnswers => {
  const merged = updates.reduce<StoredAnswers>(
    (answers, { questionId, answer }) => ({ ...answers, [questionId]: answer.trim() }),
    current
  )
  return Object.fromEntries(
    Object.entries(withCalculatedArpa(merged)).filter(
      ([questionId, answer]) => answer && questionById.has(questionId)
    )
  )
}

const normalize = (text: string) => text.trim().toLowerCase()

const canvasText = (questionId: string, answers: StoredAnswers) => {
  if (questionId === PRICING_TYPE) return revenueStreamText(answers)
  if (questionId === ARPA) return keyMetricText(answers)
  return answers[questionId]?.trim()
}

const canvasCandidates = (answers: StoredAnswers) =>
  QUESTIONS.flatMap(({ id, canvasSection }) => {
    const description = canvasSection && canvasText(id, answers)
    return canvasSection && description ? [{ sectionName: canvasSection, description }] : []
  })

const toFramework = (ideaId: string, row: FrameworkRow) => ({
  id: ideaId,
  ideaId,
  sections: FIVE_PM_SECTIONS,
  answers: Object.entries(storedAnswers(row)).map(([questionId, answer]) => ({
    questionId,
    answer,
  })),
  updatedAt: row?.updatedAt.toISOString() ?? null,
})

export const fivePmResolvers = {
  Query: {
    fivePmFramework: async (_: unknown, { ideaId }: { ideaId: string }) =>
      toFramework(ideaId, await prisma.fivePmFramework.findUnique({ where: { ideaId } })),
  },
  Mutation: {
    saveFivePmAnswers: async (
      _: unknown,
      { ideaId, answers }: { ideaId: string; answers: AnswerInput[] }
    ) => {
      const unknownIds = answers
        .map(({ questionId }) => questionId)
        .filter((questionId) => !FIVE_PM_QUESTION_IDS.includes(questionId))
      if (unknownIds.length) {
        throw userError(
          `Unknown question ids: ${unknownIds.join(', ')}. Valid ids: ${FIVE_PM_QUESTION_IDS.join(', ')}`
        )
      }
      const problems = answers.map(invalidAnswer).filter(Boolean)
      if (problems.length) throw userError(problems.join('; '))
      const idea = await prisma.idea.findUnique({ where: { id: ideaId } })
      if (!idea) throw userError(`No idea with id ${ideaId}`)
      return prisma.$transaction(async (tx) => {
        const existing = await tx.fivePmFramework.findUnique({ where: { ideaId } })
        const merged = mergeAnswers(storedAnswers(existing), answers)
        const row = await tx.fivePmFramework.upsert({
          where: { ideaId },
          create: { ideaId, answers: merged },
          update: { answers: merged },
        })
        return toFramework(ideaId, row)
      })
    },
    addFivePmAnswersToCanvas: async (_: unknown, { ideaId }: { ideaId: string }) =>
      prisma.$transaction(async (tx) => {
        const canvas = await tx.canvas.findUnique({
          where: { ideaId },
          include: { sections: { include: { assumptions: true } } },
        })
        if (!canvas) throw userError(`No canvas for idea ${ideaId}`)
        const row = await tx.fivePmFramework.findUnique({ where: { ideaId } })
        const candidates = canvasCandidates(storedAnswers(row))
        const seen = new Set(
          canvas.sections.flatMap(({ name, assumptions }) =>
            assumptions.map(({ description }) => `${name}:${normalize(description)}`)
          )
        )
        const toAdd = candidates.filter(({ sectionName, description }) => {
          const key = `${sectionName}:${normalize(description)}`
          if (seen.has(key)) return false
          seen.add(key)
          return true
        })
        const sectionIds = new Map(canvas.sections.map(({ name, id }) => [name, id]))
        for (const sectionName of new Set(toAdd.map(({ sectionName }) => sectionName))) {
          if (!sectionIds.has(sectionName)) {
            const created = await tx.canvasSection.create({
              data: { canvasId: canvas.id, name: sectionName, content: '' },
            })
            sectionIds.set(sectionName, created.id)
          }
        }
        const nextPositions = new Map(
          canvas.sections.map(({ id, assumptions }) => [
            id,
            Math.max(-1, ...assumptions.map(({ position }) => position)) + 1,
          ])
        )
        const data = toAdd.map(({ sectionName, description }) => {
          const canvasSectionId = sectionIds.get(sectionName) as string
          const position = nextPositions.get(canvasSectionId) ?? 0
          nextPositions.set(canvasSectionId, position + 1)
          return { canvasSectionId, description, position }
        })
        await tx.assumption.createMany({ data })
        return { addedCount: data.length, skippedCount: candidates.length - data.length }
      }),
  },
}
