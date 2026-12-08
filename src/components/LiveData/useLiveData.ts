import { useEffect } from 'react'
import { useApolloClient } from '@apollo/client/react'

export const LIVE_DATA_INTERVAL_MS = 5000

const skipsCache = (variables: Record<string, unknown> | undefined) => variables?.refresh === true

const useLiveData = (intervalMs = LIVE_DATA_INTERVAL_MS) => {
  const client = useApolloClient()

  useEffect(() => {
    let inFlight = false
    const refresh = () => {
      if (inFlight || document.visibilityState !== 'visible') {
        return
      }
      inFlight = true
      client
        .refetchQueries({
          include: 'active',
          onQueryUpdated: (observable) => !skipsCache(observable.variables),
        })
        .catch(() => undefined)
        .finally(() => {
          inFlight = false
        })
    }

    const timer = window.setInterval(refresh, intervalMs)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [client, intervalMs])
}

export default useLiveData
