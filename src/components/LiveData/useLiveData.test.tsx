import type { ReactNode } from 'react'
import { ApolloClient, ApolloLink, InMemoryCache, type ObservableQuery } from '@apollo/client'
import { ApolloProvider } from '@apollo/client/react'
import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import useLiveData from './useLiveData'

type RefetchOptions = {
  include: string
  onQueryUpdated: (observable: Pick<ObservableQuery, 'variables'>) => boolean
}

const setup = (intervalMs?: number) => {
  const client = new ApolloClient({ link: ApolloLink.empty(), cache: new InMemoryCache() })
  const refetchQueries = vi.spyOn(client, 'refetchQueries').mockResolvedValue([] as never)
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ApolloProvider client={client}>{children}</ApolloProvider>
  )
  const hook = renderHook(() => useLiveData(intervalMs), { wrapper })
  const lastOptions = () => refetchQueries.mock.lastCall?.[0] as unknown as RefetchOptions
  return { refetchQueries, lastOptions, ...hook }
}

const setVisibility = (state: DocumentVisibilityState) =>
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })

describe('useLiveData', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    setVisibility('visible')
  })

  afterEach(() => {
    vi.useRealTimers()
    setVisibility('visible')
  })

  it('refetches active queries when the window regains focus', async () => {
    const { refetchQueries, lastOptions } = setup()

    window.dispatchEvent(new Event('focus'))
    await vi.runOnlyPendingTimersAsync()

    expect(refetchQueries).toHaveBeenCalled()
    expect(lastOptions().include).toBe('active')
  })

  it('refetches active queries on an interval while the window is visible', async () => {
    const { refetchQueries } = setup(1000)

    await vi.advanceTimersByTimeAsync(3000)

    expect(refetchQueries).toHaveBeenCalledTimes(3)
  })

  it('leaves out queries that skip the analytics cache', async () => {
    const { lastOptions } = setup(1000)

    await vi.advanceTimersByTimeAsync(1000)

    expect(lastOptions().onQueryUpdated({ variables: { widgetId: '1', refresh: true } })).toBe(
      false
    )
    expect(lastOptions().onQueryUpdated({ variables: { widgetId: '1', refresh: false } })).toBe(
      true
    )
    expect(lastOptions().onQueryUpdated({ variables: { canvasId: '1' } })).toBe(true)
  })

  it('does not refetch while the window is hidden', async () => {
    setVisibility('hidden')
    const { refetchQueries } = setup(1000)

    await vi.advanceTimersByTimeAsync(3000)
    document.dispatchEvent(new Event('visibilitychange'))

    expect(refetchQueries).not.toHaveBeenCalled()
  })

  it('stops refetching once unmounted', async () => {
    const { refetchQueries, unmount } = setup(1000)

    unmount()
    window.dispatchEvent(new Event('focus'))
    await vi.advanceTimersByTimeAsync(3000)

    expect(refetchQueries).not.toHaveBeenCalled()
  })
})
