import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
})

// Define the standard Lean Canvas sections
const canvasSectionNames = [
  'Problem',
  'Solution',
  'Key Metrics',
  'Unique Value Proposition',
  'Unfair Advantage',
  'Channels',
  'Customer Segments',
  'Cost Structure',
  'Revenue Streams',
]

async function main() {
  console.log(`Start seeding ...`)

  const defaultCanvas =
    (await prisma.canvas.findUnique({ where: { id: 'default-canvas' } })) ??
    (await prisma.canvas.create({
      data: {
        id: 'default-canvas',
        idea: {
          create: {
            id: 'default-idea',
            name: 'Default Idea',
            description: 'Default idea',
            isDefault: true,
          },
        },
      },
    }))
  console.log(`Created or found default canvas with id: ${defaultCanvas.id}`)

  for (const name of canvasSectionNames) {
    // Use upsert: create if not exists, do nothing if it exists based on the unique canvasId and name combination
    const section = await prisma.canvasSection.upsert({
      where: {
        canvasId_name: {
          canvasId: defaultCanvas.id,
          name: name,
        },
      },
      update: {}, // No update needed if it exists
      create: {
        // Data to create if it doesn't exist
        name: name,
        content: '', // Default content to empty string
        canvas: {
          connect: { id: defaultCanvas.id },
        },
      },
    })
    console.log(`Created or found section with id: ${section.id} and name: ${section.name}`)
  }

  console.log(`Seeding finished.`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
