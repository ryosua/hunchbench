import { describe, expect, it } from 'vitest'
import { sourceErrorMessage } from './sourceErrorMessage'

const raw = '7 PERMISSION_DENIED: User does not have sufficient permissions for this property.'

describe('sourceErrorMessage', () => {
  it('asks to reconnect Google sources from Settings', () => {
    expect(sourceErrorMessage({ kind: 'credentials', provider: 'Google Analytics 4' })).toEqual({
      message:
        'Your Google Analytics 4 connection needs to be reconnected. Add a fresh service account key in Settings.',
      retryable: false,
      action: { label: 'Reconnect', href: '/settings' },
    })
  })

  it('sends other providers to Data sources', () => {
    expect(sourceErrorMessage({ kind: 'credentials', provider: 'Sender.net' })).toEqual({
      message:
        'Your Sender.net connection needs to be reconnected. Edit it in Data sources and test the connection.',
      retryable: false,
    })
  })

  it('explains missing access without the provider response', () => {
    const { message } = sourceErrorMessage({
      kind: 'permission',
      message: raw,
      provider: 'Google Analytics 4',
    })

    expect(message).toBe(
      "Google Analytics 4 won't let Hunchbench read this. Give the service account Viewer access, then try again."
    )
    expect(message).not.toContain('PERMISSION_DENIED')
  })

  it('names the metric the provider did not recognize', () => {
    expect(
      sourceErrorMessage({
        kind: 'invalidQuery',
        provider: 'Google Analytics 4',
        subject: 'xyz',
        subjectType: 'metric',
      }).message
    ).toBe(
      "Google Analytics 4 didn't recognize the metric 'xyz'. Check the name or pick one from the list."
    )
  })

  it('describes a rejected query without a name', () => {
    expect(sourceErrorMessage({ kind: 'invalidQuery', provider: 'Sender.net' }).message).toBe(
      "Sender.net couldn't run this query. Check the metric, breakdown and filters."
    )
  })

  it('asks to wait out rate limits', () => {
    expect(sourceErrorMessage({ kind: 'quota', provider: 'Google Search Console' })).toEqual({
      message: 'Google Search Console is limiting requests right now. Try again in a few minutes.',
      retryable: true,
    })
  })

  it('points to the data source settings when setup is unfinished', () => {
    expect(sourceErrorMessage({ kind: 'notConfigured', provider: 'Sender.net' }).message).toBe(
      "Your Sender.net connection isn't fully set up yet. Finish its settings in Data sources."
    )
  })

  it('falls back to a generic message without the raw text', () => {
    expect(sourceErrorMessage({ kind: 'other', message: 'socket hang up' })).toEqual({
      message: "The data source didn't load. Please try again.",
      retryable: true,
    })
  })
})
