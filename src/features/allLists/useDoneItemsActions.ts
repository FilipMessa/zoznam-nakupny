import { useCallback, useMemo } from 'react'
import { deleteItem, uncheckItem } from '@/features/items/itemApi'
import { useClearDone } from '@/features/items/useClearDone'
import {
  CLEAR_DONE_FAILED_MESSAGE,
  type DoneItemWithOrigin,
} from './allListsService'
import type { ShoppingItem } from '@/features/items/types'
import type { ShoppingList } from '@/features/lists/types'

// Actions of the combined Done section. Rows are addressed by item id alone
// (so the handlers can be passed down stable); the origin list is looked up
// from the merged done items.
export function useDoneItemsActions({
  lists,
  doneItems,
  activeItemsOf,
  requestScroll,
  expandIfCollapsed,
}: {
  lists: ShoppingList[]
  doneItems: DoneItemWithOrigin[]
  activeItemsOf: (listId: string) => ShoppingItem[]
  requestScroll: (listId: string) => void
  expandIfCollapsed: (listId: string) => void
}) {
  const originListIds = useMemo(
    () => new Map(doneItems.map(({ item, listId }) => [item.id, listId])),
    [doneItems],
  )

  const handleUncheckDone = useCallback(
    async (itemId: string) => {
      const listId = originListIds.get(itemId)
      if (listId === undefined) {
        return
      }
      requestScroll(listId)
      expandIfCollapsed(listId)
      await uncheckItem(listId, itemId, activeItemsOf(listId))
    },
    [originListIds, requestScroll, expandIfCollapsed, activeItemsOf],
  )

  const handleDeleteDone = useCallback(
    async (itemId: string) => {
      const listId = originListIds.get(itemId)
      if (listId !== undefined) {
        await deleteItem(listId, itemId)
      }
    },
    [originListIds],
  )

  const clearDone = useClearDone()
  const handleClearAllDone = useCallback(
    () =>
      clearDone(
        lists.map(({ id }) => id),
        CLEAR_DONE_FAILED_MESSAGE,
      ),
    [clearDone, lists],
  )

  return { handleUncheckDone, handleDeleteDone, handleClearAllDone }
}
