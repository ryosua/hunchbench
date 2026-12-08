import type { PrismaClient } from '../generated/prisma/client.js'
import { canvasSectionNames } from '../sections.js'

export const DEFAULT_IDEA_ID = 'default-idea'
export const DEFAULT_CANVAS_ID = 'default-canvas'

export const seedDefaultIdea = async (prisma: PrismaClient) => {
  const canvas =
    (await prisma.canvas.findUnique({ where: { id: DEFAULT_CANVAS_ID } })) ??
    (await prisma.canvas.create({
      data: {
        id: DEFAULT_CANVAS_ID,
        idea: {
          create: {
            id: DEFAULT_IDEA_ID,
            name: 'Default Idea',
            description: 'Default idea',
            isDefault: true,
          },
        },
      },
    }))

  for (const name of canvasSectionNames) {
    await prisma.canvasSection.upsert({
      where: { canvasId_name: { canvasId: canvas.id, name } },
      update: {},
      create: { name, content: '', canvas: { connect: { id: canvas.id } } },
    })
  }

  return canvas
}
