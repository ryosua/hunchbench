export const PROVIDER_MARKS: Record<string, { text: string; color: string }> = {
  googleAnalytics: { text: 'GA4', color: '#E8710A' },
  searchConsole: { text: 'SC', color: '#1A73E8' },
  sender: { text: 'SN', color: '#0B9F6E' },
}

export const providerColor = (provider: string) => PROVIDER_MARKS[provider]?.color
