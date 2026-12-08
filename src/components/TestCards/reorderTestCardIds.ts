export const reorderTestCardIds = (cardIds: string[], activeId: string, overId?: string) => {
  const oldIndex = cardIds.indexOf(activeId)
  const newIndex = overId ? cardIds.indexOf(overId) : cardIds.length - 1

  if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) {
    return cardIds
  }

  const reordered = [...cardIds]
  const [movedCardId] = reordered.splice(oldIndex, 1)
  reordered.splice(newIndex, 0, movedCardId)
  return reordered
}
