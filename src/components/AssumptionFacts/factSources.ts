export const parseSources = (value: string): string[] =>
  value
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)

export const formatSources = (sources: string[]): string => sources.join('\n')

export const isLink = (source: string): boolean => /^https?:\/\//i.test(source)
