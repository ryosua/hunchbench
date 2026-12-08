export const ASSUMPTION_PARAM = 'assumption'
export const EXPANDED_CARD_PARAM = 'card'
export const EDIT_CARD_PARAM = 'edit'

export const ideaPath = (ideaId: string) => `/ideas/${encodeURIComponent(ideaId)}`

export const testCardsPath = (ideaId: string, assumptionId?: string) => {
  const basePath = `${ideaPath(ideaId)}/test-cards`
  return assumptionId
    ? `${basePath}?${new URLSearchParams({ [ASSUMPTION_PARAM]: assumptionId })}`
    : basePath
}

export const EVIDENCE_PARAM = 'evidence'

export const dashboardPath = (ideaId: string) => `${ideaPath(ideaId)}/dashboard`

export const validationPath = (ideaId: string) => `${ideaPath(ideaId)}/validation`

export const landingPath = ({ id, assumptionCount }: { id: string; assumptionCount: number }) =>
  assumptionCount > 0 ? ideaPath(id) : validationPath(id)

export const SETTINGS_PATH = '/settings'
