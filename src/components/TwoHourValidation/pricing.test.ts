import { describe, expect, it } from 'vitest'
import { calculatedArpa, formatDollars, parseDollars, withCalculatedArpa } from './pricing'

describe('pricing', () => {
  it('parses dollar amounts', () => {
    expect(parseDollars('$1,200.50')).toBe(1200.5)
    expect(parseDollars('49')).toBe(49)
    expect(parseDollars('')).toBeNull()
    expect(parseDollars('about 10')).toBeNull()
    expect(parseDollars('-5')).toBeNull()
  })

  it('formats whole and fractional dollars', () => {
    expect(formatDollars(100)).toBe('$100')
    expect(formatDollars(8.33)).toBe('$8.33')
    expect(formatDollars(1200)).toBe('$1,200')
  })

  it('uses a monthly subscription price as the ARPA', () => {
    expect(
      calculatedArpa({
        'pricingModel.type': 'subscription',
        'pricingModel.price': '120',
        'pricingModel.billingPeriod': 'monthly',
      })
    ).toBe(120)
  })

  it('spreads a yearly subscription over 12 months', () => {
    expect(
      calculatedArpa({
        'pricingModel.type': 'subscription',
        'pricingModel.price': '100',
        'pricingModel.billingPeriod': 'annual',
      })
    ).toBe(8.33)
  })

  it('spreads a one-time payment over 12 months', () => {
    expect(calculatedArpa({ 'pricingModel.type': 'oneTime', 'pricingModel.price': '120' })).toBe(10)
  })

  it('has no calculated ARPA without a price', () => {
    expect(calculatedArpa({ 'pricingModel.type': 'oneTime' })).toBeNull()
  })

  it('replaces the ARPA answer only for calculated pricing', () => {
    expect(
      withCalculatedArpa({
        'pricingModel.type': 'oneTime',
        'pricingModel.price': '120',
        'pricingModel.arpa': '99',
      })['pricingModel.arpa']
    ).toBe('10')
    expect(
      withCalculatedArpa({ 'pricingModel.type': 'other', 'pricingModel.arpa': '99' })[
        'pricingModel.arpa'
      ]
    ).toBe('99')
  })
})
