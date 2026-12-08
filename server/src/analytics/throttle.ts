type Task<A extends unknown[], R> = (...args: A) => Promise<R>

export const limitConcurrency = <A extends unknown[], R>(
  task: Task<A, R>,
  maxInFlight: number
): Task<A, R> => {
  let inFlight = 0
  const waiting: (() => void)[] = []

  const acquire = async () => {
    if (inFlight >= maxInFlight) await new Promise<void>((resolve) => waiting.push(resolve))
    inFlight += 1
  }

  const release = () => {
    inFlight -= 1
    waiting.shift()?.()
  }

  return async (...args) => {
    await acquire()
    try {
      return await task(...args)
    } finally {
      release()
    }
  }
}

const isConcurrencyQuotaError = (error: unknown) =>
  error instanceof Error && /RESOURCE_EXHAUSTED.*concurrent/i.test(error.message)

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export const retryOnConcurrencyQuota = <A extends unknown[], R>(
  task: Task<A, R>,
  delaysMs: number[] = [1000, 2000, 4000]
): Task<A, R> => {
  const attempt = async (args: A, remaining: number[]): Promise<R> => {
    try {
      return await task(...args)
    } catch (error) {
      const [delay, ...rest] = remaining
      if (delay === undefined || !isConcurrencyQuotaError(error)) throw error
      await wait(delay)
      return attempt(args, rest)
    }
  }
  return (...args) => attempt(args, delaysMs)
}
