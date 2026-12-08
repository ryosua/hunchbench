import type { DateRange } from './types.js'

const DAY_MS = 86_400_000

export const isoDate = (date: Date): string => date.toISOString().slice(0, 10)

export const addDays = (date: string, days: number): string =>
  isoDate(new Date(Date.parse(date) + days * DAY_MS))

export const daysBetween = (from: string, to: string): number =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS)

const pad = (value: number) => String(value).padStart(2, '0')

export const localToday = (now = new Date()): string =>
  `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`

export const datesIn = ({ startDate, endDate }: DateRange): string[] =>
  endDate < startDate
    ? []
    : Array.from({ length: daysBetween(startDate, endDate) + 1 }, (_, index) =>
        addDays(startDate, index)
      )

export const latestDate = (today: string, lagDays: number) => addDays(today, -lagDays)

export const rangeEnding = (endDate: string, days: number): DateRange => ({
  startDate: addDays(endDate, 1 - days),
  endDate,
})

export const previousRange = (range: DateRange): DateRange => {
  const days = daysBetween(range.startDate, range.endDate) + 1
  return rangeEnding(addDays(range.startDate, -1), days)
}

export const dashboardRange = (today: string, lagDays: number, days: number) => {
  const current = rangeEnding(latestDate(today, lagDays), days)
  return { current, previous: previousRange(current) }
}

const dayOfWeek = (date: string) => (new Date(Date.parse(date)).getUTCDay() + 6) % 7

export const mondayOf = (date: string) => addDays(date, -dayOfWeek(date))

export const weeksIn = ({ startDate, endDate }: DateRange) =>
  endDate < startDate
    ? []
    : Array.from(
        { length: Math.floor(daysBetween(mondayOf(startDate), endDate) / 7) + 1 },
        (_, index) => addDays(mondayOf(startDate), index * 7)
      ).map((monday) => ({
        monday,
        complete: monday >= startDate && addDays(monday, 6) <= endDate,
      }))

export const shortDate = (date: string) =>
  new Date(Date.parse(date)).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
