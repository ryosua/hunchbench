export const SERVER_NAME = 'hunchbench'

export type McpServerEntry = {
  command: string
  args: string[]
  env: Record<string, string>
}

type DesktopConfig = Record<string, unknown> & { mcpServers?: Record<string, unknown> }

export const buildServerEntry = ({
  nodePath,
  entryPath,
  graphqlUrl,
}: {
  nodePath: string
  entryPath: string
  graphqlUrl: string
}): McpServerEntry => ({
  command: nodePath,
  args: [entryPath],
  env: { GRAPHQL_URL: graphqlUrl },
})

export const parseDesktopConfig = (text: string | null): DesktopConfig => {
  if (!text?.trim()) {
    return {}
  }
  const parsed: unknown = JSON.parse(text)
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('The Claude Desktop config is not a JSON object')
  }
  return parsed as DesktopConfig
}

export const mergeServerEntry = (config: DesktopConfig, entry: McpServerEntry): DesktopConfig => ({
  ...config,
  mcpServers: { ...(config.mcpServers ?? {}), [SERVER_NAME]: entry },
})
