import { describe, it, expect } from 'vitest'
import { formatSources, isLink, parseSources } from './factSources'

describe('factSources', () => {
  it('parses one trimmed source per non-empty line', () => {
    expect(parseSources(' https://a.example \n\n  notes from a call\n')).toEqual([
      'https://a.example',
      'notes from a call',
    ])
  })

  it('formats sources one per line', () => {
    expect(formatSources(['a', 'b'])).toBe('a\nb')
  })

  it('treats only http and https sources as links', () => {
    expect(isLink('https://a.example')).toBe(true)
    expect(isLink('HTTP://a.example')).toBe(true)
    expect(isLink('javascript:alert(1)')).toBe(false)
    expect(isLink('a phone call')).toBe(false)
  })
})
