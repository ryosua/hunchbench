export type ClaudeDesktopStatus = {
  configPath: string
  claudeInstalled: boolean
  connected: boolean
  otherCommand: string | null
  preview: string
}

export type ClaudeDesktopConnection = {
  configPath: string
  backupPath: string | null
}

export type DesktopBridge = {
  claudeDesktop: {
    status: () => Promise<ClaudeDesktopStatus>
    connect: () => Promise<ClaudeDesktopConnection>
  }
  database: {
    backUp: () => Promise<string | null>
    restore: () => Promise<boolean>
  }
}

export const desktopBridge = (): DesktopBridge | undefined =>
  (window as Window & { hunchbench?: DesktopBridge }).hunchbench
