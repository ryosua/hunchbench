export type ErrorReport = { where?: string; operation?: string }

export const reportError = (error: unknown, report: ErrorReport = {}) => {
  const label = [report.where, report.operation].filter(Boolean).join(' · ')
  console.error(`[Hunchbench] ${label || 'Error'}`, error)
}
