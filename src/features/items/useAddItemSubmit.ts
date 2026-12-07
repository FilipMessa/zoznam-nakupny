import { useState } from 'react'
import { ITEM_QUANTITY_ENABLED } from '@/constants/featureFlags'
import { useAuth } from '@/features/auth/useAuth'
import { addItem, readdPurchasedItem } from './itemApi'
import { purchasedItemFor } from './itemService'
import type { AddItemError, PurchaseMemoryEntry, ShoppingItem } from './types'

export interface UseAddItemSubmitParams {
  // null while there's nowhere to add to yet (the All Lists screen before a
  // target list is picked) -- submitting is then a no-op.
  listId: string | null
  uid: string
  activeItems: ShoppingItem[]
  // The target List's done Items, newest first: an add whose name matches
  // one (typed or picked from the suggestions) brings that Item back from
  // here rather than adding a duplicate.
  doneItems: ShoppingItem[]
  onAddStart: (listId: string) => void
}

export interface UseAddItemSubmitResult {
  addError: AddItemError | null
  handleAdd: (
    item: string | PurchaseMemoryEntry,
    quantity?: string,
  ) => Promise<void>
}

export function useAddItemSubmit({
  listId,
  uid,
  activeItems,
  doneItems,
  onAddStart,
}: UseAddItemSubmitParams): UseAddItemSubmitResult {
  const { user } = useAuth()
  const [addError, setAddError] = useState<AddItemError | null>(null)

  const handleAdd = async (
    item: string | PurchaseMemoryEntry,
    quantity?: string,
  ) => {
    if (!listId) {
      return
    }
    onAddStart(listId)
    setAddError(null)
    const author = { uid, displayName: user?.displayName }
    try {
      // Typed text and a picked suggestion behave the same: a name already
      // in the target List's Done section comes back from there (keeping
      // its own text) instead of being added a second time.
      const text = typeof item === 'string' ? item : item.text
      const purchased = purchasedItemFor(doneItems, text)
      if (purchased) {
        await readdPurchasedItem(
          listId,
          purchased.id,
          author,
          activeItems,
          ITEM_QUANTITY_ENABLED ? (quantity ?? '') : undefined,
        )
        return
      }
      await addItem(listId, { text, quantity }, author, activeItems)
    } catch {
      setAddError('unknown')
    }
  }

  return { addError, handleAdd }
}
