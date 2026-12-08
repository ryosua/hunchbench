type Entry = { value: Promise<unknown>; expiresAt: number }

export type Cache = <T>(key: string, load: () => Promise<T>, refresh?: boolean) => Promise<T>

export const createCache = (ttlMs: number, now: () => number = Date.now): Cache => {
  const entries = new Map<string, Entry>()

  return <T>(key: string, load: () => Promise<T>, refresh = false): Promise<T> => {
    const entry = entries.get(key)
    if (!refresh && entry && entry.expiresAt > now()) return entry.value as Promise<T>
    const value = load()
    entries.set(key, { value, expiresAt: now() + ttlMs })
    value.catch(() => {
      if (entries.get(key)?.value === value) entries.delete(key)
    })
    return value
  }
}
