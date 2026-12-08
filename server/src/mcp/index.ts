import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js'

import { canvasTools, canvasToolsByName } from './tools.js'
import { createHttpExecutor, type GraphQLExecutor } from './executor.js'

const executorFromEnvironment = async (): Promise<{
  executor: GraphQLExecutor
  description: string
}> => {
  if (process.env.GRAPHQL_URL && !process.env.HUNCHBENCH_DB) {
    return {
      executor: createHttpExecutor(process.env.GRAPHQL_URL),
      description: process.env.GRAPHQL_URL,
    }
  }
  const { createDatabaseExecutor } = await import('./local.js')
  return createDatabaseExecutor()
}

const connection = executorFromEnvironment()

const server = new Server({ name: 'hunchbench', version: '1.0.0' }, { capabilities: { tools: {} } })

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: canvasTools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  })),
}))

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const tool = canvasToolsByName.get(request.params.name)

  if (!tool) {
    return {
      isError: true,
      content: [{ type: 'text' as const, text: `Unknown tool "${request.params.name}"` }],
    }
  }

  try {
    const { executor } = await connection
    const result = await tool.execute(request.params.arguments ?? {}, executor)
    return { content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }] }
  } catch (error) {
    return {
      isError: true,
      content: [
        { type: 'text' as const, text: error instanceof Error ? error.message : String(error) },
      ],
    }
  }
})

const main = async () => {
  const { description } = await connection
  await server.connect(new StdioServerTransport())
  console.error(`hunchbench MCP server ready, using ${description}`)
}

main().catch((error) => {
  console.error('Failed to start MCP server:', error)
  process.exit(1)
})
