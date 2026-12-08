import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js'

import { canvasTools, canvasToolsByName } from './tools.js'
import { createHttpExecutor } from './executor.js'

const graphqlUrl = process.env.GRAPHQL_URL ?? 'http://localhost:4000/graphql'
const executor = createHttpExecutor(graphqlUrl)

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
  await server.connect(new StdioServerTransport())
  console.error(`hunchbench MCP server ready, talking to ${graphqlUrl}`)
}

main().catch((error) => {
  console.error('Failed to start MCP server:', error)
  process.exit(1)
})
