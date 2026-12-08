import { closestCenter, pointerWithin } from '@dnd-kit/core'
import type { CollisionDetection } from '@dnd-kit/core'
import { isColumnStatus } from './columns'
import { reorderTestCardIds } from './reorderTestCardIds'

type BoardCard = {
  id: string
  status: string
}

export type BoardMove = {
  cardId: string
  status: string
  orderedIds: string[]
}

const sameOrder = (first: string[], second: string[]) =>
  first.length === second.length && first.every((id, index) => id === second[index])

export const dropStatus = (cards: BoardCard[], overId: unknown) =>
  cards.find((card) => card.id === overId)?.status ?? (isColumnStatus(overId) ? overId : null)

export const planMove = (cards: BoardCard[], activeId: unknown, overId: unknown) => {
  const draggedCard = cards.find((card) => card.id === activeId)
  const targetStatus = dropStatus(cards, overId)

  if (!draggedCard || !targetStatus || activeId === overId) {
    return null
  }

  const targetCardId = cards.find((card) => card.id === overId)?.id
  const targetIds = cards.filter((card) => card.status === targetStatus).map((card) => card.id)
  const move = { cardId: draggedCard.id, status: targetStatus }

  if (draggedCard.status === targetStatus) {
    const orderedIds = reorderTestCardIds(targetIds, draggedCard.id, targetCardId)
    return sameOrder(orderedIds, targetIds) ? null : { ...move, orderedIds }
  }

  const targetIndex = targetCardId ? targetIds.indexOf(targetCardId) : targetIds.length
  return {
    ...move,
    orderedIds: [
      ...targetIds.slice(0, targetIndex),
      draggedCard.id,
      ...targetIds.slice(targetIndex),
    ],
  }
}

export const applyMove = <Card extends BoardCard>(cards: Card[], move: BoardMove | null) => {
  if (!move) {
    return cards
  }

  const cardsById = new Map(cards.map((card) => [card.id, card]))
  const movedCards = move.orderedIds.flatMap((id, position) => {
    const card = cardsById.get(id)
    return card ? [{ ...card, status: move.status, position }] : []
  })

  return [...cards.filter((card) => !move.orderedIds.includes(card.id)), ...movedCards]
}

export const reorderInput = (canvasId: string, move: BoardMove, assumptionId?: string) => ({
  canvasId,
  status: move.status,
  testCardIds: move.orderedIds,
  assumptionId: assumptionId ?? null,
})

export const boardCollisionDetection: CollisionDetection = (args) => {
  const pointerCollisions = pointerWithin(args)

  if (!pointerCollisions.length) {
    return closestCenter(args)
  }

  const cardCollision = pointerCollisions.find(({ id }) => !isColumnStatus(id))
  return [cardCollision ?? pointerCollisions[0]]
}
